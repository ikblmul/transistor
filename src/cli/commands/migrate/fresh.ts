import { Command } from "@oclif/core";
import { runScript } from "../../lib/pm";

export default class MigrateFresh extends Command {
  static description = "Drop schema and re-run all migrations from scratch";

  async run() {
    runScript("migrate:fresh");
  }
}
