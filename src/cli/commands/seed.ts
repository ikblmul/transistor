import { Command } from "@oclif/core";
import { runScript } from "../lib/pm";

export default class Seed extends Command {
  static description = "Seed admin user, roles, and permissions";

  async run() {
    runScript("seed");
  }
}
