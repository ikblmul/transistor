import { Command } from "@oclif/core";
import { runScript } from "../../lib/pm";

export default class Migrate extends Command {
  static description = "Run pending TypeORM migrations";

  async run() {
    runScript("migrate");
  }
}
