import { Command } from "@oclif/core";
import { runScript } from "../lib/pm";

export default class Start extends Command {
  static description = "Run compiled dist/index.js";

  async run() {
    runScript("start");
  }
}
