import { Args, Command } from "@oclif/core";
import chalk from "chalk";
import * as fse from "fs-extra";
import * as os from "os";
import * as path from "path";
import * as yaml from "js-yaml";
import ora from "ora";
import inquirer from "inquirer";

// ── Palette ───────────────────────────────────────────────────────────────────
const c = {
  title:   chalk.bold.blueBright,
  label:   chalk.cyan,
  value:   chalk.greenBright,
  dim:     chalk.gray,
  success: chalk.green,
  warn:    chalk.yellow,
  error:   chalk.red,
  cyan:    chalk.cyan,
  divider: chalk.blue("─".repeat(48)),
};

const EXCLUDE = [
  "node_modules",
  "dist",
  ".git",
  ".superpowers",
  "generator",
  "docs",
  "src/cli",
  ".env",
  "transistor.yml",
  "CLAUDE.md",
  "AGENTS.md",
];

const AGENT_FILE: Record<string, string> = {
  claude: "CLAUDE.md",
  codex: "AGENTS.md",
};

const copyFilter = (sourceDir: string) => (src: string) => {
  const rel = path.relative(sourceDir, src);
  if (!rel) return true;
  return !EXCLUDE.some((ex) => rel === ex || rel.startsWith(ex + path.sep));
};

export default class SetupInit extends Command {
  static description = "Scaffold a fresh project from this boilerplate";

  static args = {
    projectName: Args.string({ description: "Project directory name", required: true }),
  };

  async run() {
    const { args } = await this.parse(SetupInit);
    const projectName = args.projectName;
    const targetDir = path.resolve(process.cwd(), projectName);
    const sourceDir = path.resolve(__dirname, "../../../../");

    if (fse.existsSync(targetDir)) {
      this.error(`Directory "${projectName}" already exists.`);
    }

    this.log("");
    this.log(c.title(`  ◆ Transistor — Project Setup`));
    this.log(c.divider);
    this.log(`  ${c.label("project")}  ${c.value(projectName)}`);
    this.log(c.divider);
    this.log("");

    // ── 1. Copy boilerplate structure ─────────────────────────────────────────
    const tmpDir = path.join(os.tmpdir(), `transistor-${Date.now()}`);
    const structureSpinner = ora({
      text: c.label("Setup structure..."),
      color: "cyan",
    }).start();
    try {
      await fse.copy(sourceDir, tmpDir, { filter: copyFilter(sourceDir) });
      await fse.move(tmpDir, targetDir);
      structureSpinner.succeed(c.success("Setup structure ") + c.dim(`→ ./${projectName}`));
    } catch (err) {
      await fse.remove(tmpDir).catch(() => {});
      structureSpinner.fail(c.error("Failed to copy structure"));
      throw err;
    }

    // ── 2. Copy .env ──────────────────────────────────────────────────────────
    const envSpinner = ora({
      text: c.label("Copying .env..."),
      color: "cyan",
    }).start();
    const envSrc = path.join(sourceDir, ".env");
    if (fse.existsSync(envSrc)) {
      await fse.copy(envSrc, path.join(targetDir, ".env"));
      envSpinner.succeed(c.success("Copied .env"));
    } else {
      envSpinner.warn(c.warn(".env not found — skipped"));
    }

    this.log("");

    // ── 3. Choose AI agent ────────────────────────────────────────────────────
    const { provider } = await inquirer.prompt<{ provider: "claude" | "codex" }>([
      {
        type: "list",
        name: "provider",
        message: c.label("Which AI agent will you use?"),
        choices: [
          { name: `${chalk.greenBright("claude")}`, value: "claude" },
          { name: `${chalk.blueBright("codex")}`, value: "codex" },
        ],
      },
    ]);

    // ── 4. Copy AI agent config file ─────────────────────────────────────────
    const agentFile = AGENT_FILE[provider];
    const agentSrc = path.join(sourceDir, "CLAUDE.md"); // source is always CLAUDE.md
    const agentDest = path.join(targetDir, agentFile);
    const agentSpinner = ora({ text: c.label(`Copying ${agentFile}...`), color: "cyan" }).start();
    if (fse.existsSync(agentSrc)) {
      await fse.copy(agentSrc, agentDest);
      agentSpinner.succeed(c.success(`Copied ${agentFile}`));
    } else {
      agentSpinner.warn(c.warn(`${agentFile} not found — skipped`));
    }

    // ── 5. Choose package manager ─────────────────────────────────────────────
    const { packageManager } = await inquirer.prompt<{ packageManager: "pnpm" | "npm" | "yarn" }>([
      {
        type: "list",
        name: "packageManager",
        message: c.label("Which package manager will you use?"),
        choices: [
          { name: `${chalk.greenBright("pnpm")}  ${c.dim("(recommended)")}`, value: "pnpm" },
          { name: `${chalk.blueBright("npm")}`, value: "npm" },
          { name: `${chalk.cyan("yarn")}`, value: "yarn" },
        ],
        default: "pnpm",
      },
    ]);

    // ── 5. Write transistor.yml ───────────────────────────────────────────────
    const transistorContent = yaml.dump({
      project: { name: projectName },
      "ai-agent": { provider },
      tools: { "package-manager": packageManager },
    });
    fse.writeFileSync(path.join(targetDir, "transistor.yml"), transistorContent, "utf8");

    // ── Summary ───────────────────────────────────────────────────────────────
    this.log("");
    this.log(c.divider);
    this.log(`  ${c.success("✔")} ${c.title("Project ready!")}  ${c.dim(`→ ./${projectName}`)}`);
    this.log(c.divider);
    this.log(`  ${c.label("AI agent        ")}  ${c.value(provider)}`);
    this.log(`  ${c.label("Package manager ")}  ${c.value(packageManager)}`);
    this.log(c.divider);
    this.log(`  ${c.dim("Next steps:")}`);
    this.log(`  ${c.cyan("$")} ${chalk.white(`cd ${projectName}`)}`);
    this.log(`  ${c.cyan("$")} ${chalk.white(`${packageManager} install`)}`);
    this.log(`  ${c.cyan("$")} ${chalk.white(`${packageManager} dev`)}`);
    this.log("");
  }
}
