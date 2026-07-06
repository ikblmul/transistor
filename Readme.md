# forestaq-service

A backend REST API built with **TypeScript**, **Express**, and **TypeORM** following **Clean Architecture** principles.

---

## Tech Stack

| Concern | Technology |
|---|---|
| Language | TypeScript 4.9 |
| HTTP Framework | Express 4 |
| ORM | TypeORM 0.3 |
| Database | PostgreSQL (`pg` 8) |
| Password Hashing | Argon2 |
| Validation | Zod |
| Runtime (dev) | ts-node + nodemon |
| Runtime (prod) | Node.js (compiled `dist/`) |

---

## Architecture

The project is structured around **Clean Architecture** (also called Hexagonal Architecture). Dependencies flow strictly inward — infrastructure depends on domain, domain depends on nothing external.

```
src/
├── index.ts                   # Entry point — wires env, DB, Express
├── bootstrap.ts               # Manual DI — composes the dependency graph
│
├── infrastructure/            # Frameworks & adapters (outermost layer)
│   ├── adapter/
│   │   ├── controller/        # HTTP → usecase mapping
│   │   ├── routes/            # Express route definitions
│   │   └── webserver/         # Express app setup
│   └── config/                # Env-var config
│
├── domain/                    # Core business logic (no framework imports)
│   ├── interfaces/            # Contracts: repository & usecase interfaces
│   ├── repositories/          # Repository implementations (TypeORM)
│   ├── usecases/              # Business logic implementations
│   ├── validate/              # Zod validation schemas
│   ├── helper/                # Utilities: hashing, pagination, errors
│   └── models/                # Base model
│
├── data-sources/              # DB connectivity
│   ├── interfaces/            # Connection contract
│   ├── impl/                  # DataSource factory (PostgreSQL)
│   └── orm/typeorm/           # TypeORM entity definitions
│
└── tools/db/
    ├── ormconfig.ts           # TypeORM CLI config (migrations)
    └── migration/             # SQL migration files
```

### Dependency Flow

```
Routes → Controllers → Usecases → Repositories → TypeORM DataSource
                             ↑
                        Validation (Zod)
                        Helpers (hash, paginate)
```

---

## Layers

### `data-sources/`
Controls the flow of raw data into the application. Manages external data connections (PostgreSQL), defines the connection contract, and holds TypeORM entity definitions. Implements the **Pentagon Data Pattern** — the application never talks directly to the database driver, only through this layer's abstractions.

### `domain/`
The living core of the application. Contains three sub-concerns:
- **models** — data structures used for general internal communication
- **repositories** — bridge between `data-sources` and `usecases`; hide ORM details behind interfaces
- **usecases** — all business/domain logic lives here; this is the only layer that changes when business rules change

### `infrastructure/`
The presentation/HTTP layer. Handles Express routing, controller binding, request parsing, and response formatting. Depends on domain interfaces, never on domain implementations directly.

---

## Key Patterns

### Manual Dependency Injection

All dependencies are composed in `bootstrap.ts`. No DI container — just explicit constructor injection:

```ts
const userRepository = new UserRepositoryImpl(sqlDatasource);
const userUsecase    = new UserUsercasesImpl(userRepository);
const userController = new UserController(userUsecase);
```

### Repository Pattern

Domain layer defines a `UserRepository` interface. The data layer provides `UserRepositoryImpl`. Usecases only know about the interface — swapping the database requires only a new implementation.

### Contract-Based Design

Every cross-layer dependency is expressed as a TypeScript interface in `domain/interfaces/`. Implementations live in their respective layers and are injected at startup.

### Result Types (No Thrown Errors)

Usecases return union types instead of throwing:

```ts
Promise<UserOutput | ErrorResult>
```

Business errors are values, not exceptions.

### Validation at the Boundary

Zod schemas in `domain/validate/` run at the start of each usecase method before any business logic or DB access.

---

## Getting Started

### Prerequisites

- Node.js v18+
- pnpm
- PostgreSQL running locally

### Install

```bash
pnpm install
```

### Environment

Fill in `.env`:

```env
DB_USER=postgres
DB_PASS=yourpassword
DB_NAME=bidder
DB_HOST=localhost
DB_PORT=5432
PORT=9000
```

### Run Migrations

```bash
pnpm migrate
```

### Development

```bash
pnpm dev
```

Runs with `ts-node` + nodemon. Watches `src/**` and reloads on any `.ts`, `.json`, or `.env` change.

### Production Build

```bash
pnpm build    # compiles TypeScript → dist/
pnpm start    # runs dist/index.js
```

---

## Project Conventions

| Convention | Example |
|---|---|
| Implementation files | `user-repository-impl.ts` |
| Interface/contract files | `sql-connection-contract.ts` |
| Validation files | `user-validate.ts` |
| Usecase return types | `Promise<Data \| ErrorResult>` |
| Repository return types | `Promise<Entity \| NotFound>` |

---

## Database

TypeORM with `synchronize: false` — schema changes go through explicit migrations, never auto-sync.

```bash
# Create a new migration
pnpm migrate:create -- MigrationName

# Run pending migrations
pnpm migrate
```

Entities are auto-loaded from `src/data-sources/orm/typeorm/*.ts`.

---

## Password Security

Passwords are hashed with **Argon2** (native module). The `domain/helper/hash.ts` wrapper handles both hashing and verification using a project-level salt from config.
