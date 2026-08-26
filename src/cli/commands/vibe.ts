import { Command } from "@oclif/core";
import * as fse from "fs-extra";
import * as yaml from "js-yaml";
import * as path from "path";
import * as os from "os";
import { spawnSync, spawn } from "child_process";
import * as clack from "@clack/prompts";
import chalk from "chalk";

const AGENT_BIN: Record<string, string> = {
  claude:   "claude",
  codex:    "codex",
  opencode: "opencode",
};

const AGENT_INSTALL: Record<string, string> = {
  claude:   "npm install -g @anthropic-ai/claude-code",
  codex:    "npm install -g @openai/codex",
  opencode: "npm install -g opencode",
};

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
1. Migration     → src/tools/db/migration/<timestamp>-<Name>.ts
2. Entity        → src/data-sources/orm/typeorm/<name>.ts
3. Interface     → src/domain/interfaces/dao/<name>.ts
4. Validation    → src/domain/validate/<name>-validate.ts
5. Repository    → src/domain/repositories/<name>-repository-impl.ts
6. Usecase       → src/domain/usecases/<name>-usecases-impl.ts
7. Controller    → src/infrastructure/adapter/controller/<name>-controller.ts
8. Routes        → src/infrastructure/adapter/routes/<name>-routes.ts
9. Wire          → update src/bootstrap.ts and src/infrastructure/adapter/webserver/express.ts

STEP 3 — After all files are created:
Check if graphify is available: which graphify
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
  return spawnSync("which", [bin], { stdio: "pipe" }).status === 0;
}

export default class Vibe extends Command {
  static description = "Start an AI-assisted vibe coding session for this project";

  async run() {
    clack.intro(chalk.bold.blueBright("◆ Transistor — Vibe Mode"));

    // ── 1. Resolve agent ──────────────────────────────────────────────────────
    const provider = getProvider();
    const bin = AGENT_BIN[provider] ?? provider;

    clack.log.info(`AI agent: ${chalk.greenBright(provider)}`);

    // ── 2. Check binary ───────────────────────────────────────────────────────
    if (!binaryExists(bin)) {
      const installCmd = AGENT_INSTALL[provider] ?? `install ${bin}`;
      clack.log.error(`Agentic CLI not found: ${chalk.bold(bin)}`);
      clack.note(installCmd, "Install it with");
      clack.outro(chalk.red("Setup required before vibe."));
      process.exit(1);
    }

    // ── 3. Multiline request ──────────────────────────────────────────────────
    const request = await clack.multiline({
      message: "What do you want to build?",
      placeholder: "Describe your feature, resource, or idea...",
      validate: (v) => (!v?.trim() ? "Please describe what you want to build." : undefined),
    });

    if (clack.isCancel(request)) {
      clack.cancel("Vibe cancelled.");
      process.exit(0);
    }

    // ── 4. Launch AI CLI ──────────────────────────────────────────────────────
    const ctxFile = path.join(os.tmpdir(), `transistor-vibe-${Date.now()}.md`);
    fse.writeFileSync(ctxFile, `${VIBE_CONTEXT}\n${(request as string).trim()}`, "utf8");

    clack.outro(chalk.dim(`Launching ${chalk.bold(bin)}...`));

    await new Promise<void>((resolve) => {
      const child = spawn(
        bin,
        [`Read the instructions in ${ctxFile} first, then proceed.`],
        { stdio: "inherit", env: { ...process.env, FORCE_COLOR: "1" } }
      );
      child.on("close", () => { fse.removeSync(ctxFile); resolve(); });
      child.on("error", () => { fse.removeSync(ctxFile); resolve(); });
    });
  }
}
