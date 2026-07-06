import { Args, Command } from "@oclif/core";
import * as fse from "fs-extra";
import * as path from "path";
import * as yaml from "js-yaml";
import ora from "ora";
import inquirer from "inquirer";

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
];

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

    // ── 1. Copy boilerplate structure ─────────────────────────────────────────
    const structureSpinner = ora("Setup structure...").start();
    try {
      fse.mkdirSync(targetDir, { recursive: true });
      await fse.copy(sourceDir, targetDir, { filter: copyFilter(sourceDir) });
      structureSpinner.succeed("Setup structure...");
    } catch (err) {
      structureSpinner.fail("Failed to copy structure");
      throw err;
    }

    // ── 2. Copy .env ──────────────────────────────────────────────────────────
    const envSpinner = ora("Copying .env...").start();
    const envSrc = path.join(sourceDir, ".env");
    if (fse.existsSync(envSrc)) {
      await fse.copy(envSrc, path.join(targetDir, ".env"));
      envSpinner.succeed("Copied .env");
    } else {
      envSpinner.warn(".env not found — skipped");
    }

    // ── 3. Choose AI agent ────────────────────────────────────────────────────
    const { provider } = await inquirer.prompt<{ provider: "claude" | "codex" }>([
      {
        type: "list",
        name: "provider",
        message: "Which AI agent will you use?",
        choices: ["claude", "codex"],
      },
    ]);

    // ── 4. Write transistor.yml ───────────────────────────────────────────────
    const transistorContent = yaml.dump({
      project: { name: projectName },
      "ai-agent": { provider },
    });
    fse.writeFileSync(path.join(targetDir, "transistor.yml"), transistorContent, "utf8");

    this.log(`\n✓ Project "${projectName}" ready at ./${projectName}`);
    this.log(`  AI agent : ${provider}`);
    this.log(`\n  Next steps:`);
    this.log(`    cd ${projectName}`);
    this.log(`    pnpm install`);
    this.log(`    pnpm dev`);
  }
}
