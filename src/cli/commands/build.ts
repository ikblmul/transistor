import { Command } from "@oclif/core";
import { runScript } from "../lib/pm";

export default class Build extends Command {
  static description = "Compile TypeScript → dist/";

  async run() {
    runScript("build");
  }
}
