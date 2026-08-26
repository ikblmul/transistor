import { Command, Flags } from "@oclif/core";
import * as fse from "fs-extra";
import * as path from "path";
import * as os from "os";
import { spawnSync, spawn } from "child_process";
import * as clack from "@clack/prompts";
import chalk from "chalk";
import * as yaml from "js-yaml";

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

function discoverDomains(): string[] {
  const usecasesDir = path.join(process.cwd(), "src/domain/usecases");
  if (!fse.existsSync(usecasesDir)) return [];
  return fse
    .readdirSync(usecasesDir)
    .filter((f) => f.endsWith("-usecases-impl.ts"))
    .map((f) => f.replace("-usecases-impl.ts", ""));
}

function buildSurpriseContext(domains: string[], userInput: string): string {
  return `
You are working inside a TypeScript Clean Architecture project.

IMPORTANT: Read the CLAUDE.md (or AGENTS.md) file in the project root FIRST before doing anything.

=== TASK: GENERATE SEED DATA ===

Generate realistic seed data for the following domain resources:
${domains.map((d) => `- ${d}`).join("\n")}

Create a seed script at src/tools/db/seed/data-seed.ts that:
1. Uses TypeORM DataSource (same AppDataSource pattern as src/tools/db/ormconfig.ts)
2. Inserts realistic, related data for each domain listed above
3. Handles FK dependencies — seed referenced entities before dependents
4. Reads all usecase Input types from src/domain/interfaces/dao/ to know exactly what fields are expected
5. Is idempotent where possible (clear table or skip if already seeded)

=== USER REQUEST ===
${userInput}
`.trim();
}

function buildManualContext(inputs: Record<string, string>): string {
  const entries = Object.entries(inputs)
    .map(([domain, input]) => `### ${domain}\n${input}`)
    .join("\n\n");

  return `
You are working inside a TypeScript Clean Architecture project.

IMPORTANT: Read the CLAUDE.md (or AGENTS.md) file in the project root FIRST before doing anything.

=== TASK: GENERATE SEED DATA ===

Create a seed script at src/tools/db/seed/data-seed.ts that:
1. Uses TypeORM DataSource (same AppDataSource pattern as src/tools/db/ormconfig.ts)
2. Reads all usecase Input types from src/domain/interfaces/dao/ to know exactly what fields are expected
3. Handles FK dependencies — seed referenced entities before dependents
4. Is idempotent where possible

Generate data for each domain as specified below:

${entries}
`.trim();
}

export default class GenerateData extends Command {
  static description = "Generate seed data via AI agent — surprise mode or manual per-domain";

  static flags = {
    only: Flags.string({
      multiple: true,
      description: "Limit to specific domain(s) — e.g. --only user role",
    }),
  };

  async run() {
    const { flags } = await this.parse(GenerateData);

    clack.intro(chalk.bold.blueBright("◆ Transistor — Generate Data"));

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

    // 2. Discover domains from usecase files
    const allDomains = discoverDomains();
    if (allDomains.length === 0) {
      clack.log.warn("No usecases found in src/domain/usecases/.");
      clack.outro(chalk.yellow("Nothing to seed — create resources first."));
      return;
    }

    // 3. Validate --only against discovered domains
    let domains = allDomains;
    if (flags.only?.length) {
      const invalid = flags.only.filter((d) => !allDomains.includes(d));
      if (invalid.length) {
        clack.log.error(`Unknown domain(s): ${chalk.red(invalid.join(", "))}`);
        clack.note(allDomains.join(", "), "Available domains");
        process.exit(1);
      }
      domains = flags.only;
    }

    clack.log.info(`Domains: ${chalk.cyan(domains.join(", "))}`);

    // 4. Mode select
    const mode = await clack.select({
      message: "How do you want to generate data?",
      options: [
        {
          value: "surprise",
          label: "Surprise me",
          hint: "AI picks realistic data for all selected domains",
        },
        {
          value: "manual",
          label: "Manual",
          hint: "Describe what you want for each domain individually",
        },
      ],
    });

    if (clack.isCancel(mode)) {
      clack.cancel("Cancelled.");
      process.exit(0);
    }

    let contextContent: string;

    if (mode === "surprise") {
      const userInput = await clack.multiline({
        message: "Describe what you want (optional — press Enter to skip)",
        placeholder: "e.g. e-commerce scenario: 3 users, 5 products, 2 orders each...",
      });

      if (clack.isCancel(userInput)) {
        clack.cancel("Cancelled.");
        process.exit(0);
      }

      contextContent = buildSurpriseContext(
        domains,
        (userInput as string)?.trim() || "Generate realistic demo data."
      );
    } else {
      // Manual: prompt per domain
      const inputs: Record<string, string> = {};

      for (const domain of domains) {
        const input = await clack.multiline({
          message: `What data do you want for ${chalk.bold(domain)}?`,
          placeholder: `e.g. 5 ${domain} records with realistic names and valid FK references...`,
          validate: (v) => (!v?.trim() ? `Describe what you want for ${domain}.` : undefined),
        });

        if (clack.isCancel(input)) {
          clack.cancel("Cancelled.");
          process.exit(0);
        }

        inputs[domain] = (input as string).trim();
      }

      contextContent = buildManualContext(inputs);
    }

    // 5. Write context file and launch agent
    const ctxFile = path.join(os.tmpdir(), `transistor-data-${Date.now()}.md`);
    fse.writeFileSync(ctxFile, contextContent, "utf8");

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
