require("dotenv").config();

import express, { Express } from "express";
import CreateSqlConnection from "./data-sources/impl/data-source-postgres";
import config from "./infrastructure/config/config";
import bootstrap from "./bootstrap";
import { startConsumer } from "./infrastructure/messaging/rabbitmq";

const app: Express = express();
const port = process.env.PORT || 8000;

const mysqlConnection = CreateSqlConnection({
  db: config.database.name,
  username: config.database.username as string,
  password: config.database.password as string,
  host: config.database.host,
  port: config.database.port,
});

const { eventHandlers } = bootstrap({
  appExpress: app,
  sqlDatasource: mysqlConnection,
});

app.listen(port, () => {
  console.log(`Listening on port ${port}`);
});

startConsumer(eventHandlers).catch((err) => {
  console.error("[RabbitMQ] Failed to start consumer:", err);
});
