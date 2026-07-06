import * as fse from "fs-extra";
import * as yaml from "js-yaml";
import * as path from "path";
import { spawnSync } from "child_process";

function getPackageManager(): string {
  const configPath = path.join(process.cwd(), "transistor.yml");
  if (fse.existsSync(configPath)) {
    const config = yaml.load(fse.readFileSync(configPath, "utf8")) as any;
    return config?.tools?.["package-manager"] || "pnpm";
  }
  return "pnpm";
}

export function runScript(script: string, extraArgs: string[] = []): void {
  const pm = getPackageManager();
  // yarn doesn't need '--' separator; npm/pnpm do
  const args = pm === "yarn"
    ? [script, ...extraArgs]
    : ["run", script, ...(extraArgs.length ? ["--", ...extraArgs] : [])];
  const result = spawnSync(pm, args, { stdio: "inherit", shell: false });
  if (result.status !== 0) process.exit(result.status ?? 1);
}
