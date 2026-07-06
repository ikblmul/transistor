import { Command } from "@oclif/core";
import chalk from "chalk";
import * as fse from "fs-extra";
import * as yaml from "js-yaml";
import * as path from "path";
import { spawnSync } from "child_process";
import inquirer from "inquirer";

const c = {
  title:   chalk.bold.blueBright,
  label:   chalk.cyan,
  value:   chalk.greenBright,
  dim:     chalk.gray,
  error:   chalk.redBright,
  warn:    chalk.yellow,
  divider: chalk.blue("─".repeat(48)),
};

const AGENT_BIN: Record<string, string> = {
  claude: "claude",
  codex:  "codex",
};

const AGENT_INSTALL: Record<string, string> = {
  claude: "npm install -g @anthropic-ai/claude-code",
  codex:  "npm install -g @openai/codex",
};

// ── The predefined vibe prompt injected before the user's request ─────────────
const VIBE_CONTEXT = `
You are working inside a TypeScript Clean Architecture project.

IMPORTANT: Read the CLAUDE.md (or AGENTS.md) file in the project root FIRST before doing anything. All naming conventions, layer rules, and patterns are defined there. Follow them strictly.

=== IF THE USER WANTS TO CREATE AN API RESOURCE ===

STEP 1 — Collect field definitions.
Before writing any code, you MUST have field definitions from the user in this exact format:

  fieldName:type,required|optional,db:notnull|db:nullable

  Examples:
    username:string,required,db:notnull
    email:string,required,db:notnull
    age:number,optional,db:nullable
    status:enum(active|inactive),required,db:notnull

If the user has NOT provided field definitions in that format, stop and ask them to provide it before continuing. Do not invent or assume field definitions.

STEP 2 — Once fields are confirmed, create files in this exact order:
1. Migration     → src/tools/db/migration/<timestamp>-<Name>.ts   (create table, drop in down())
2. Entity        → src/data-sources/orm/typeorm/<name>.ts          (TypeORM entity)
3. Interface     → src/domain/interfaces/dao/<name>.ts             (Output, Input, Repository, Usecase)
4. Validation    → src/domain/validate/<name>-validate.ts          (Zod schema)
5. Repository    → src/domain/repositories/<name>-repository-impl.ts
6. Usecase       → src/domain/usecases/<name>-usecases-impl.ts
7. Controller    → src/infrastructure/adapter/controller/<name>-controller.ts
8. Routes        → src/infrastructure/adapter/routes/<name>-routes.ts
9. Wire          → update src/bootstrap.ts and src/infrastructure/adapter/webserver/express.ts

STEP 3 — After all files are created:
Check if graphify is available by running: which graphify
If found, run graphify to regenerate the API index.

=== USER REQUEST ===
`.trim();

function getProvider(): string {
  const configPath = path.join(process.cwd(), "transistor.yml");
  if (fse.existsSync(configPath)) {
    const config = yaml.load(fse.readFileSync(configPath, "utf8")) as any;
    return config?.["ai-agent"]?.provider || "claude";
  }
  return "claude";
}

function binaryExists(bin: string): boolean {
  const result = spawnSync("which", [bin], { stdio: "pipe" });
  return result.status === 0;
}

export default class Vibe extends Command {
  static description = "Start an AI-assisted vibe coding session for this project";

  async run() {
    this.log("");
    this.log(c.title("  ◆ Transistor — Vibe Mode"));
    this.log(c.divider);

    // ── 1. Resolve agent ──────────────────────────────────────────────────────
    const provider = getProvider();
    const bin = AGENT_BIN[provider] ?? provider;

    this.log(`  ${c.label("AI agent")}  ${c.value(provider)}`);
    this.log(c.divider);
    this.log("");

    // ── 2. Check if the CLI binary is installed ───────────────────────────────
    if (!binaryExists(bin)) {
      const installCmd = AGENT_INSTALL[provider] ?? `install ${bin}`;
      this.log(c.error(`  ✖ The agentic CLI you chose was not found: ${chalk.bold(bin)}`));
      this.log(`  ${c.dim("Please install it:")}`);
      this.log(`  ${chalk.white(installCmd)}`);
      this.log("");
      process.exit(1);
    }

    // ── 3. Ask user what they want to build ───────────────────────────────────
    const { request } = await inquirer.prompt<{ request: string }>([
      {
        type:    "input",
        name:    "request",
        message: c.label("What do you want to build?"),
        validate: (v: string) => v.trim().length > 0 || "Please describe what you want to build.",
      },
    ]);

    this.log("");
    this.log(c.dim("  Launching vibe session..."));
    this.log("");

    // ── 4. Build full prompt and launch the AI CLI ────────────────────────────
    const fullPrompt = `${VIBE_CONTEXT}\n${request.trim()}`;

    spawnSync(bin, [fullPrompt], { stdio: "inherit" });
  }
}
