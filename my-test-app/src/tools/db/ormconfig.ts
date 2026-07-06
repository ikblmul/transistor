import { DataSource } from "typeorm";
import "reflect-metadata";
import "dotenv/config";
import config from "../../infrastructure/config/config";

const AppDataSource = new DataSource({
  type: "postgres",
  host: config.database.host,
  port: config.database.port,
  username: config.database.username,
  password: config.database.password,
  database: config.database.name,
  logging: true,
  synchronize: false,
  ssl: config.database.ssl ? { rejectUnauthorized: false } : false,
  migrationsRun: false,
  migrations: ["src/tools/db/migration/*.ts"],
  migrationsTableName: "history",
});

export default AppDataSource;
