import { Args, Command } from "@oclif/core";
import { runScript } from "../../lib/pm";

export default class MigrateCreate extends Command {
  static description = "Scaffold a new TypeORM migration file";

  static args = {
    name: Args.string({ description: "Migration name (PascalCase)", required: true }),
  };

  async run() {
    const { args } = await this.parse(MigrateCreate);
    runScript("migrate:create", [args.name]);
  }
}
