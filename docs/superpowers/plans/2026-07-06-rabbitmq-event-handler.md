# RabbitMQ Event-Driven Handler Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a RabbitMQ event bus to the clean architecture — a publisher usecases can call to emit events, and a consumer that maps queues to typed domain handlers, started alongside the Express server.

**Architecture:** RabbitMQ infrastructure lives in `src/infrastructure/messaging/`. Domain owns only interfaces (`IEventPublisher`, `IEventHandler<T>`) — no amqplib imports cross the boundary. Handlers are domain objects wired in `bootstrap.ts` exactly like controllers, then passed to `startConsumer` in `index.ts`.

**Tech Stack:** `amqplib` (Node.js AMQP 0-9-1 client), TypeScript, existing Zod + errorResult patterns.

## Global Constraints

- No DI container — manual constructor injection everywhere, matching existing bootstrap pattern.
- Domain layer (`src/domain/`) must import zero infrastructure packages — amqplib stays in `src/infrastructure/`.
- Return error values, never throw, in domain-layer code.
- snake_case env vars, camelCase TypeScript properties — match `config.ts` convention.
- Existing `pnpm` lockfile; add packages with `pnpm add`.

---

## File Map

| File | Status | Purpose |
|------|--------|---------|
| `src/domain/interfaces/messaging.ts` | **Create** | `IEventHandler<T>` and `IEventPublisher` interfaces |
| `src/infrastructure/messaging/rabbitmq.ts` | **Create** | Connection singleton, `RabbitMQPublisher`, `startConsumer` |
| `src/domain/events/handlers/user-registered-handler.ts` | **Create** | Example handler — demonstrates the pattern |
| `src/infrastructure/config/config.ts` | **Modify** | Add `rabbitmq.url` |
| `.env` / `.env.example` | **Modify** | Add `RABBITMQ_URL` |
| `src/bootstrap.ts` | **Modify** | Instantiate handlers, return them alongside controllers |
| `src/index.ts` | **Modify** | Call `startConsumer` with handlers after DB init |

---

### Task 1: Dependencies + Config + Domain Interfaces

**Files:**
- Modify: `src/infrastructure/config/config.ts`
- Modify: `.env`
- Modify: `.env.example`
- Create: `src/domain/interfaces/messaging.ts`

**Interfaces:**
- Produces:
  - `IEventHandler<T>` — `{ queue: string; handle(payload: T): Promise<void> }`
  - `IEventPublisher` — `{ publish(queue: string, payload: unknown): Promise<void> }`

- [ ] **Step 1: Install amqplib**

```bash
pnpm add amqplib
pnpm add -D @types/amqplib
```

Expected: lock file updated, no errors.

- [ ] **Step 2: Add RABBITMQ_URL to config.ts**

Replace the current `config.ts` content with:

```ts
const config = {
  database: {
    username: process.env.DB_USER,
    password: process.env.DB_PASS,
    name: process.env.DB_NAME || "dummy",
    host: process.env.DB_HOST || "localhost",
    port: Number(process.env.DB_PORT || 5432),
    ssl: process.env.DB_SSL === "true",
  },

  salt: process.env.HASH_SALT || "poiajsoidaloisfhnosenfoinhsoif",

  jwt: {
    secret: process.env.JWT_SECRET || "transistor-local-secret",
    expiresInSeconds: Number(process.env.JWT_EXPIRES_IN_SECONDS || 3600),
  },

  rabbitmq: {
    url: process.env.RABBITMQ_URL || "amqp://localhost",
  },
};

export default config;
```

- [ ] **Step 3: Add RABBITMQ_URL to .env and .env.example**

Append to `.env`:
```
RABBITMQ_URL=amqp://localhost
```

Append to `.env.example`:
```
RABBITMQ_URL=amqp://localhost
```

- [ ] **Step 4: Create the domain messaging interfaces**

Create `src/domain/interfaces/messaging.ts`:

```ts
export interface IEventHandler<T = unknown> {
  queue: string;
  handle(payload: T): Promise<void>;
}

export interface IEventPublisher {
  publish(queue: string, payload: unknown): Promise<void>;
}
```

- [ ] **Step 5: Verify TypeScript compiles**

```bash
pnpm build
```

Expected: no errors.

- [ ] **Step 6: Commit**

```bash
git add src/domain/interfaces/messaging.ts src/infrastructure/config/config.ts .env.example
git commit -m "feat: add RabbitMQ config and domain messaging interfaces"
```

---

### Task 2: RabbitMQ Infrastructure (Connection + Publisher + Consumer)

**Files:**
- Create: `src/infrastructure/messaging/rabbitmq.ts`

**Interfaces:**
- Consumes: `IEventHandler<T>` and `IEventPublisher` from `src/domain/interfaces/messaging.ts`
- Produces:
  - `RabbitMQPublisher` — class implementing `IEventPublisher`
  - `startConsumer(handlers: IEventHandler[])` — async function, starts consuming all queues

- [ ] **Step 1: Create the infrastructure file**

Create `src/infrastructure/messaging/rabbitmq.ts`:

```ts
import amqp, { Channel, Connection } from "amqplib";
import config from "../config/config";
import { IEventHandler, IEventPublisher } from "../../domain/interfaces/messaging";

let _connection: Connection | null = null;
let _channel: Channel | null = null;

const getChannel = async (): Promise<Channel> => {
  if (_channel) return _channel;
  _connection = await amqp.connect(config.rabbitmq.url);
  _channel = await _connection.createChannel();

  _connection.on("close", () => {
    console.error("[RabbitMQ] Connection closed — restart required");
    _connection = null;
    _channel = null;
  });

  return _channel;
};

export class RabbitMQPublisher implements IEventPublisher {
  async publish(queue: string, payload: unknown): Promise<void> {
    const ch = await getChannel();
    await ch.assertQueue(queue, { durable: true });
    ch.sendToQueue(
      queue,
      Buffer.from(JSON.stringify(payload)),
      { persistent: true }
    );
  }
}

export const startConsumer = async (handlers: IEventHandler[]): Promise<void> => {
  if (handlers.length === 0) return;

  const ch = await getChannel();
  ch.prefetch(1); // process one message at a time per consumer

  for (const handler of handlers) {
    await ch.assertQueue(handler.queue, { durable: true });
    ch.consume(handler.queue, async (msg) => {
      if (!msg) return;
      try {
        const payload = JSON.parse(msg.content.toString());
        await handler.handle(payload);
        ch.ack(msg);
      } catch (err) {
        console.error(`[RabbitMQ] Handler error on queue "${handler.queue}":`, err);
        // ponytail: nack without requeue → dead-letter or discard; add requeue logic if needed
        ch.nack(msg, false, false);
      }
    });
    console.log(`[RabbitMQ] Consuming queue: ${handler.queue}`);
  }
};
```

- [ ] **Step 2: Verify TypeScript compiles**

```bash
pnpm build
```

Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add src/infrastructure/messaging/rabbitmq.ts
git commit -m "feat: add RabbitMQ publisher and consumer infrastructure"
```

---

### Task 3: Example Handler + Wiring

**Files:**
- Create: `src/domain/events/handlers/user-registered-handler.ts`
- Modify: `src/bootstrap.ts`
- Modify: `src/index.ts`

**Interfaces:**
- Consumes:
  - `IEventHandler<T>` from `src/domain/interfaces/messaging.ts`
  - `UserUsecase` from `src/domain/interfaces/dao/user.ts` (for handlers that need business logic)
  - `startConsumer` from `src/infrastructure/messaging/rabbitmq.ts`
- Produces: `eventHandlers: IEventHandler[]` exported from `bootstrap.ts` for `index.ts` to pass to `startConsumer`

- [ ] **Step 1: Create an example event handler**

Create `src/domain/events/handlers/user-registered-handler.ts`:

```ts
import { IEventHandler } from "../../interfaces/messaging";

interface UserRegisteredPayload {
  userId: number;
  email: string;
  username: string;
}

// ponytail: console.log here — swap for a real notification/email usecase when needed
export class UserRegisteredHandler implements IEventHandler<UserRegisteredPayload> {
  queue = "user.registered";

  async handle(payload: UserRegisteredPayload): Promise<void> {
    console.log(
      `[UserRegisteredHandler] New user registered: ${payload.username} <${payload.email}> (id=${payload.userId})`
    );
  }
}
```

- [ ] **Step 2: Update bootstrap.ts to wire handlers**

Replace `src/bootstrap.ts` with:

```ts
import { Express } from "express";
import { DataSource } from "typeorm";
import UserRepositoryImpl from "./domain/repositories/user-repository-impl";
import UserUsercasesImpl from "./domain/usecases/user-usecases-impl";
import RoleRepositoryImpl from "./domain/repositories/role-repository-impl";
import RoleUsecasesImpl from "./domain/usecases/role-usecases-impl";
import express, { requireControllers } from "./infrastructure/adapter/webserver/express";
import AuthController from "./infrastructure/adapter/controller/auth-controller";
import UserController from "./infrastructure/adapter/controller/user-controller";
import RoleController from "./infrastructure/adapter/controller/role-controller";
import { UserRegisteredHandler } from "./domain/events/handlers/user-registered-handler";
import { IEventHandler } from "./domain/interfaces/messaging";

interface InputBootstrap {
  sqlDatasource: DataSource;
  appExpress: Express;
}

interface BootstrapResult {
  eventHandlers: IEventHandler[];
}

const bootstrap = ({ appExpress, sqlDatasource }: InputBootstrap): BootstrapResult => {
  const userRepository = new UserRepositoryImpl(sqlDatasource);
  const roleRepository = new RoleRepositoryImpl(sqlDatasource);

  const userUsecase = new UserUsercasesImpl(userRepository);
  const roleUsecase = new RoleUsecasesImpl(roleRepository);

  const controllers: requireControllers = {
    authController: new AuthController(userUsecase),
    userController: new UserController(userUsecase),
    roleController: new RoleController(roleUsecase),
  };

  express(appExpress, controllers);

  const eventHandlers: IEventHandler[] = [
    new UserRegisteredHandler(),
    // add more handlers here
  ];

  return { eventHandlers };
};

export default bootstrap;
```

- [ ] **Step 3: Update index.ts to start the consumer**

Replace `src/index.ts` with:

```ts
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
```

- [ ] **Step 4: Verify TypeScript compiles**

```bash
pnpm build
```

Expected: no errors.

- [ ] **Step 5: Smoke test (requires a running RabbitMQ)**

Start a local RabbitMQ (Docker):
```bash
docker run -d --name rabbitmq -p 5672:5672 -p 15672:15672 rabbitmq:3-management
```

Start the app:
```bash
pnpm dev
```

Expected console output includes:
```
[RabbitMQ] Consuming queue: user.registered
Listening on port 3000
```

Publish a test message via the RabbitMQ management UI (http://localhost:15672, guest/guest):
- Queue: `user.registered`
- Body: `{"userId":1,"email":"test@example.com","username":"testuser"}`

Expected log:
```
[UserRegisteredHandler] New user registered: testuser <test@example.com> (id=1)
```

- [ ] **Step 6: Commit**

```bash
git add src/domain/events/handlers/user-registered-handler.ts src/bootstrap.ts src/index.ts
git commit -m "feat: wire RabbitMQ consumer with example UserRegisteredHandler"
```

---

## Adding a New Handler (Ongoing Pattern)

For each new event type:
1. Create `src/domain/events/handlers/<event-name>-handler.ts` implementing `IEventHandler<YourPayload>`
2. If the handler needs business logic, inject a usecase via constructor
3. Add the handler instance to `eventHandlers` array in `bootstrap.ts`

No other files need to change. The consumer picks it up automatically.

## Publishing Events from a Usecase

Inject `IEventPublisher` into any usecase that needs to emit events:

```ts
// in the usecase constructor
constructor(
  private userRepository: UserRepository,
  private publisher: IEventPublisher
) {}

// after a successful operation:
await this.publisher.publish("user.registered", { userId: user.id, email: user.email, username: user.username });
```

Wire the publisher in `bootstrap.ts`:
```ts
import { RabbitMQPublisher } from "./infrastructure/messaging/rabbitmq";

const publisher = new RabbitMQPublisher();
const userUsecase = new UserUsercasesImpl(userRepository, publisher);
```

---

## Self-Review

**Spec coverage:** Publisher + consumer both covered. Handler pattern demonstrated. Wiring in bootstrap + index covered. Adding handlers documented.

**Placeholder scan:** No TBDs. All code blocks are complete and runnable.

**Type consistency:** `IEventHandler` used as the array type in both `bootstrap.ts` and `startConsumer` signature. `IEventPublisher` used in both `RabbitMQPublisher` and the usecase injection example.
