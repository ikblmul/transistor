import { Command } from "@oclif/core";
import * as fse from "fs-extra";
import * as path from "path";
import * as os from "os";
import { spawnSync, spawn } from "child_process";
import * as clack from "@clack/prompts";
import chalk from "chalk";
import * as yaml from "js-yaml";

const AGENT_BIN: Record<string, string> = {
  claude: "claude",
  codex: "codex",
  opencode: "opencode",
};

const AGENT_INSTALL: Record<string, string> = {
  claude: "npm install -g @anthropic-ai/claude-code",
  codex: "npm install -g @openai/codex",
  opencode: "npm install -g opencode",
};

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

function buildConsultContext(request: string): string {
  return `
You are a software architect consulting on a TypeScript Clean Architecture project.

IMPORTANT: Read the CLAUDE.md (or AGENTS.md) file in the project root FIRST to understand the architecture conventions.

=== CONSULTATION TASK ===

The user wants to build the following:

${request}

Your job:
1. Analyze the request and identify what domain resources (usecases) need to be created
2. For each resource, briefly explain its purpose and list its key fields
3. Identify any dependencies between resources (e.g. "order depends on user and product")
4. At the END of your response, output a clearly labeled summary block in this exact format:

RESOURCES:
- resource-name: short description
- resource-name: short description

Do NOT write any code. This is a planning consultation only.
`.trim();
}

function buildWorkerContext(resource: string, request: string): string {
  return `
You are working inside a TypeScript Clean Architecture project.

IMPORTANT: Read the CLAUDE.md (or AGENTS.md) file in the project root FIRST before doing anything. All naming conventions, layer rules, and patterns are defined there. Follow them strictly.

=== YOUR TASK ===

Implement the "${resource}" resource as part of this larger project:

${request}

STEP 1 — If field definitions are not provided below, infer reasonable fields from context and the resource name. Confirm your assumed fields before writing code.

STEP 2 — Create files in this exact order:
1. Migration     → src/tools/db/migration/<timestamp>-<Name>.ts
2. Entity        → src/data-sources/orm/typeorm/<name>.ts
3. Interface     → src/domain/interfaces/dao/<name>.ts
4. Validation    → src/domain/validate/<name>-validate.ts
5. Repository    → src/domain/repositories/<name>-repository-impl.ts
6. Usecase       → src/domain/usecases/<name>-usecases-impl.ts
7. Controller    → src/infrastructure/adapter/controller/<name>-controller.ts
8. Routes        → src/infrastructure/adapter/routes/<name>-routes.ts
9. Wire          → update src/bootstrap.ts and src/infrastructure/adapter/webserver/express.ts

STEP 3 — After all files are created, check if graphify is available: which graphify. If found, run it.

Focus ONLY on the "${resource}" resource. Do not implement other resources.
`.trim();
}

async function spawnInteractive(bin: string, ctxFile: string): Promise<void> {
  return new Promise((resolve) => {
    const child = spawn(
      bin,
      [`Read the instructions in ${ctxFile} first, then proceed.`],
      { stdio: "inherit", env: { ...process.env, FORCE_COLOR: "1" } }
    );
    child.on("close", () => { fse.removeSync(ctxFile); resolve(); });
    child.on("error", () => { fse.removeSync(ctxFile); resolve(); });
  });
}

function spawnWorker(bin: string, ctxFile: string, logFile: string): void {
  const log = fse.openSync(logFile, "w");
  const child = spawn(
    bin,
    ["-p", `Read the instructions in ${ctxFile} first, then proceed.`],
    {
      stdio: ["ignore", log, log],
      detached: true,
      cwd: process.cwd(),
      env: { ...process.env, FORCE_COLOR: "0" },
    }
  );
  child.on("close", () => {
    fse.closeSync(log);
    fse.removeSync(ctxFile);
  });
  child.unref();
}

export default class Consult extends Command {
  static description = "Consult AI on what to build, then spawn one worker agent per resource";

  async run() {
    clack.intro(chalk.bold.blueBright("◆ Transistor — Consult"));

    // 1. Resolve agent
    const provider = getProvider();
    const bin = AGENT_BIN[provider] ?? provider;
    clack.log.info(`AI agent: ${chalk.greenBright(provider)}`);

    if (!binaryExists(bin)) {
      const installCmd = AGENT_INSTALL[provider] ?? `install ${bin}`;
      clack.log.error(`Agentic CLI not found: ${chalk.bold(bin)}`);
      clack.note(installCmd, "Install it with");
      clack.outro(chalk.red("Setup required."));
      process.exit(1);
    }

    // 2. What do you want to build?
    const request = await clack.multiline({
      message: "What do you want to build?",
      placeholder: "Describe your feature or system idea...",
      validate: (v) => (!v?.trim() ? "Please describe what you want to build." : undefined),
    });

    if (clack.isCancel(request)) {
      clack.cancel("Cancelled.");
      process.exit(0);
    }

    const requestText = (request as string).trim();

    // 3. Consult phase — interactive agent analyzes and plans
    clack.log.step("Starting consultation...");

    const consultCtx = path.join(os.tmpdir(), `transistor-consult-${Date.now()}.md`);
    fse.writeFileSync(consultCtx, buildConsultContext(requestText), "utf8");

    await spawnInteractive(bin, consultCtx);

    // 4. After consultation: ask which resources to scaffold
    const resourceInput = await clack.text({
      message: "Which resources should we scaffold? (comma-separated)",
      placeholder: "user, product, order",
      validate: (v) => (!v?.trim() ? "Enter at least one resource name." : undefined),
    });

    if (clack.isCancel(resourceInput)) {
      clack.cancel("Cancelled.");
      process.exit(0);
    }

    const resources = (resourceInput as string)
      .split(",")
      .map((r) => r.trim().toLowerCase())
      .filter(Boolean);

    if (resources.length === 0) {
      clack.outro(chalk.yellow("No resources specified."));
      return;
    }

    // 5. Confirm
    clack.note(resources.map((r) => `• ${r}`).join("\n"), "Resources to scaffold");

    const agreed = await clack.confirm({
      message: `Spawn ${resources.length} worker agent(s)?`,
    });

    if (clack.isCancel(agreed) || !agreed) {
      clack.cancel("Cancelled.");
      process.exit(0);
    }

    // 6. Spawn one worker per resource in parallel
    const logsDir = path.join(os.tmpdir(), `transistor-workers-${Date.now()}`);
    fse.mkdirpSync(logsDir);

    for (const resource of resources) {
      const workerCtx = path.join(os.tmpdir(), `transistor-worker-${resource}-${Date.now()}.md`);
      const logFile = path.join(logsDir, `${resource}.log`);
      fse.writeFileSync(workerCtx, buildWorkerContext(resource, requestText), "utf8");
      spawnWorker(bin, workerCtx, logFile);
      clack.log.success(`Worker spawned: ${chalk.bold(resource)}`);
    }

    clack.outro(
      `${resources.length} worker(s) running in background.\n` +
      chalk.dim(`Logs → ${logsDir}/`)
    );
  }
}
