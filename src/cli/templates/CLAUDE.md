# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
transistor setup init <projectName>        # scaffold a new project from this boilerplate
transistor generate resource <name>        # scaffold all 8 architecture layers for a resource
transistor vibe                            # AI-assisted vibe coding session (reads transistor.yml for agent)

transistor dev                             # start dev server (ts-node + nodemon)
transistor build                           # compile TypeScript → dist/
transistor start                           # run compiled dist/index.js
transistor migrate                         # run pending TypeORM migrations
transistor migrate fresh                   # drop schema + re-run all migrations from scratch
transistor migrate create <MigrationName>  # scaffold a new migration file
transistor seed                            # seed admin user, roles, permissions
```

> `transistor` reads `transistor.yml` → `tools.package-manager` to pick pnpm / npm / yarn.
> If no `transistor.yml` is found, it defaults to pnpm.

No test suite is configured (`pnpm test` exits with error).

## Architecture

Clean Architecture with strict inward dependency flow:

```
infrastructure → domain → data-sources
(HTTP/Express)  (logic)   (TypeORM/PostgreSQL)
```

**Naming Conventions**

- **Descriptive names** — no single-letter identifiers; name things by what they do (`query` not `q`, `getUserById` not `g`).
- **camelCase** — variables, object properties, functions, method names. e.g. `thisIsMyObject`, `getById`, `roleRepository`.
- **PascalCase** — classes and constructors only. e.g. `UserUsecasesImpl`, `RoleRepositoryImpl`, `RabbitMQPublisher`.
- **No leading/trailing underscores** — `_private` and `private_` are forbidden; use `WeakMap` or `#privateField` if true privacy is needed.
- **No `self`/`that` aliases** — never save `this` to a variable; use arrow functions or `.bind()` instead.
- **Filename = default export name** — a file exporting `class UserController` is named `user-controller.ts`.
- **camelCase for default function exports**, PascalCase for default class exports.
- **Acronyms** — all-caps or all-lowercase, never mixed: `SMSContainer`, `HTTPRequests`, or `smsContainer`, `httpRequests`.
- **DB columns** — snake_case at the DB level (enforced by TypeORM `@Column({ name: 'snake_case' })`), camelCase in TypeScript properties.

**Wiring point:** `src/bootstrap.ts` manually composes the entire dependency graph — repositories → usecases → controllers — and passes them into Express. There is no DI container. Every new resource requires wiring in both `bootstrap.ts` and `express.ts`.

**Layers:**

- `src/data-sources/` — PostgreSQL DataSource factory and TypeORM entity definitions. `synchronize: false`; all schema changes go through migrations in `src/tools/db/migration/`.
- `src/domain/` — all business logic. No framework imports allowed here.
  - `interfaces/dao/` — TypeScript interfaces for repository and usecase contracts; the only cross-layer dependency surface.
  - `repositories/` — TypeORM implementations of repository interfaces. Return raw data only — no mapping, no filtering logic.
  - `usecases/` — business logic; each method validates with Zod first, then calls the repository. All data shaping and mapping happens here.
  - `validate/` — Zod schemas, one file per resource.
  - `helper/` — `error.ts` (ErrorResult factory), `hash.ts` (Argon2 wrap), `paginate.ts`, `route-helper.ts` (controller-to-Express adapter).
- `src/infrastructure/` — Express setup, route definitions, controllers. Controllers are thin — call one usecase method and return the response. No mapping logic in controllers.

## Key Patterns

**Return types, not thrown errors.** Usecases and repositories return union types:
- Usecase methods: `Promise<SomeOutput | ErrorResult>` where `ErrorResult = { message: string; error: string }`.
- Repository methods: `Promise<Entity | NotFound>` where `NotFound = null` and `SomethingWrong = boolean`.
- Use `errorResult(message, type?)` from `domain/helper/error.ts` to construct error values.

**Layer responsibilities (strict):**
- Repository: fetch and return raw data. Nothing else.
- Usecase: validate input (Zod), call repository, map/shape output, apply business rules.
- Controller: parse request, call one usecase, return HTTP response. No data transformation.

**Route wiring.** Routes receive a `CtrlParamRouter<TController>` (produced by `AdapterCtrl`) and call `.action("methodName")` to bind a controller method.

**Validation boundary.** Zod validation runs at the top of every usecase method before any DB or business logic. Schemas live in `domain/validate/`.

**Soft delete.** Use TypeORM `@DeleteDateColumn({ name: "deleted_at" })` on the entity and `repo.softDelete(id)` in the repository.

**DB column naming.** snake_case for all columns. TypeScript properties remain camelCase — use `@Column({ name: 'phone_number' })` to map.

**Config.** All env vars read through `src/infrastructure/config/config.ts`. Required: `DB_USER`, `DB_PASS`, `DB_NAME`, `DB_HOST`, `DB_PORT`, `PORT`.

## Adding a New Resource

Follow this order to add a new CRUD resource:

1. **Migration** — `src/tools/db/migration/<timestamp>-<Name>.ts`
2. **Entity** — `src/data-sources/orm/typeorm/<name>.ts`
3. **Interface** — `src/domain/interfaces/dao/<name>.ts` — `Output`, `Input`, `Repository`, `Usecase` interfaces
4. **Validation** — `src/domain/validate/<name>-validate.ts` — Zod schema
5. **Repository** — `src/domain/repositories/<name>-repository-impl.ts`
6. **Usecase** — `src/domain/usecases/<name>-usecases-impl.ts`
7. **Controller** — `src/infrastructure/adapter/controller/<name>-controller.ts`
8. **Routes** — `src/infrastructure/adapter/routes/<name>-routes.ts`
9. **Wire** — add to `src/bootstrap.ts` and `src/infrastructure/adapter/webserver/express.ts`
