import { Args, Command } from "@oclif/core";
import * as clack from "@clack/prompts";
import chalk from "chalk";
import * as fse from "fs-extra";
import * as os from "os";
import * as path from "path";
import * as yaml from "js-yaml";

const EXCLUDE = [
  "node_modules", "dist", ".git", ".superpowers", "generator",
  "docs", "src/cli", ".env", "transistor.yml", "CLAUDE.md", "AGENTS.md",
];

const AGENT_FILE: Record<string, string> = {
  claude: "CLAUDE.md",
  codex:  "AGENTS.md",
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
      clack.cancel(`Directory "${projectName}" already exists.`);
      process.exit(1);
    }

    clack.intro(chalk.bold.blueBright(`◆ Transistor — New Project: ${chalk.greenBright(projectName)}`));

    // ── 1. Copy boilerplate ───────────────────────────────────────────────────
    const s1 = clack.spinner();
    s1.start("Copying boilerplate structure...");
    const tmpDir = path.join(os.tmpdir(), `transistor-${Date.now()}`);
    try {
      await fse.copy(sourceDir, tmpDir, { filter: copyFilter(sourceDir) });
      await fse.move(tmpDir, targetDir);

      s1.stop(`Structure ready → ./${projectName}`);
    } catch (err) {
      await fse.remove(tmpDir).catch(() => {});
      s1.stop("Failed to copy structure");
      throw err;
    }

    // ── 2. Copy .env ──────────────────────────────────────────────────────────
    const s2 = clack.spinner();
    s2.start("Copying .env...");
    const envSrc = path.join(sourceDir, ".env");
    if (fse.existsSync(envSrc)) {
      await fse.copy(envSrc, path.join(targetDir, ".env"));
      s2.stop("Copied .env");
    } else {
      s2.stop();
      clack.log.warn(".env not found — skipped");
    }

    // ── 3. Choose AI agent ────────────────────────────────────────────────────
    const provider = await clack.select({
      message: "Which AI agent will you use?",
      options: [
        { label: "claude", value: "claude", hint: "Anthropic" },
        { label: "codex",  value: "codex",  hint: "OpenAI" },
      ],
    });

    if (clack.isCancel(provider)) { clack.cancel("Setup cancelled."); process.exit(0); }

    // ── 4. Copy AI agent config ───────────────────────────────────────────────
    const agentFile = AGENT_FILE[provider as string];
    const s3 = clack.spinner();
    s3.start(`Copying ${agentFile}...`);
    const agentSrc = path.join(__dirname, "../../templates/CLAUDE.md");
    if (fse.existsSync(agentSrc)) {
      await fse.copy(agentSrc, path.join(targetDir, agentFile));
      s3.stop(`Copied ${agentFile}`);
    } else {
      s3.stop();
      clack.log.warn(`${agentFile} not found — skipped`);
    }

    // ── 5. Choose package manager ─────────────────────────────────────────────
    const packageManager = await clack.select({
      message: "Which package manager will you use?",
      options: [
        { label: "pnpm", value: "pnpm", hint: "recommended" },
        { label: "npm",  value: "npm" },
        { label: "yarn", value: "yarn" },
      ],
    });

    if (clack.isCancel(packageManager)) { clack.cancel("Setup cancelled."); process.exit(0); }

    // ── 6. Write transistor.yml ───────────────────────────────────────────────
    fse.writeFileSync(
      path.join(targetDir, "transistor.yml"),
      yaml.dump({
        project:    { name: projectName },
        "ai-agent": { provider },
        tools:      { "package-manager": packageManager },
      }),
      "utf8"
    );

    // ── Summary ───────────────────────────────────────────────────────────────
    clack.note(
      `cd ${projectName}\n${packageManager} install\n${packageManager} run dev`,
      "Next steps"
    );

    clack.outro(chalk.green(`✔ Project "${projectName}" is ready!`));
  }
}
