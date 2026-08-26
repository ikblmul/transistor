import { Command } from "@oclif/core";
import { runScript } from "../lib/pm";

export default class Dev extends Command {
  static description = "Start the dev server (ts-node + nodemon)";

  async run() {
    runScript("dev");
  }
}
