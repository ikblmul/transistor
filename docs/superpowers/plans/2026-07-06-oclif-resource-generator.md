# Oclif Resource Generator CLI Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add an oclif CLI with a single `generate:resource <name>` command that scaffolds all 8 boilerplate files for a new CRUD resource, then prints the two wiring snippets for `bootstrap.ts` and `express.ts`.

**Architecture:** The CLI lives in `src/cli/` and is run with `pnpm cli generate:resource <name>` via `ts-node`. Templates are inline string functions — no template files on disk. The command is idempotent per file (it will overwrite if you re-run). The existing yeoman `generator/` directory is left untouched.

**Tech Stack:** `@oclif/core` (command framework), `ts-node` (runtime), existing TypeScript compiler config.

## Global Constraints

- Naming follows Airbnb §23 + project conventions: PascalCase classes, camelCase variables/methods, kebab-case filenames.
- Domain layer (`src/domain/`) imports zero infrastructure packages.
- No DI container — manual wiring, matching existing bootstrap pattern.
- `pnpm` only (no npm/yarn).
- No test suite configured — verification is a manual smoke test.

---

## File Map

| File | Status | Purpose |
|------|--------|---------|
| `src/cli/commands/generate/resource.ts` | **Create** | The `generate:resource` oclif command + all template functions |
| `src/cli/run.ts` | **Create** | oclif entry point (delegates to `@oclif/core` run) |
| `package.json` | **Modify** | Add `@oclif/core` dep, `cli` script, `oclif` config block |

---

### Task 1: oclif Setup (Dependency + Config + Entry Point)

**Files:**
- Modify: `package.json`
- Create: `src/cli/run.ts`

**Interfaces:**
- Produces: `pnpm cli --help` prints oclif help without error

- [ ] **Step 1: Install @oclif/core**

```bash
pnpm add @oclif/core
```

Expected: `@oclif/core` appears in `package.json` dependencies.

- [ ] **Step 2: Add oclif config + cli script to package.json**

Open `package.json`. Add the `"cli"` script and `"oclif"` block:

```json
{
  "scripts": {
    "cli": "ts-node src/cli/run.ts"
  },
  "oclif": {
    "bin": "craft",
    "dirname": "craft",
    "commands": "./src/cli/commands"
  }
}
```

(Merge into existing `scripts` — do not replace the whole file.)

- [ ] **Step 3: Create the CLI entry point**

Create `src/cli/run.ts`:

```ts
import { run, handle } from "@oclif/core";

run(void 0, import.meta.url).catch(handle);
```

- [ ] **Step 4: Verify TypeScript compiles**

```bash
pnpm build
```

Expected: no errors (the cli entry point compiles cleanly).

- [ ] **Step 5: Smoke test — help output**

```bash
pnpm cli --help
```

Expected output includes:
```
VERSION
  bidder-node/1.0.0

USAGE
  $ craft [COMMAND]
```

---

### Task 2: `generate:resource` Command

**Files:**
- Create: `src/cli/commands/generate/resource.ts`

**Interfaces:**
- Consumes: `@oclif/core` — `Args`, `Command`
- Produces: running `pnpm cli generate:resource product` creates 8 files and prints wiring instructions

- [ ] **Step 1: Create the command file**

Create `src/cli/commands/generate/resource.ts` with the full content below:

```ts
import { Args, Command } from "@oclif/core";
import * as fs from "fs";
import * as path from "path";

const toPascal = (s: string) =>
  s.split("-").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join("");

const toCamel = (s: string) => {
  const p = toPascal(s);
  return p.charAt(0).toLowerCase() + p.slice(1);
};

const write = (filePath: string, content: string) => {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content, "utf8");
  console.log(`  created  ${filePath}`);
};

// ── Templates ─────────────────────────────────────────────────────────────────

const migrationTemplate = (name: string, Name: string, timestamp: number) => `\
import { MigrationInterface, QueryRunner, Table } from "typeorm";

export class ${Name}${timestamp} implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.createTable(
      new Table({
        name: "${name}",
        columns: [
          { name: "id", type: "int", isPrimary: true, isGenerated: true, generationStrategy: "increment" },
          { name: "created_at", type: "timestamp", default: "now()" },
          { name: "updated_at", type: "timestamp", default: "now()" },
          { name: "deleted_at", type: "timestamp", isNullable: true },
        ],
      }),
      true
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable("${name}");
  }
}
`;

const entityTemplate = (name: string, Name: string) => `\
import {
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from "typeorm";

@Entity("${name}")
export class ${Name} {
  @PrimaryGeneratedColumn()
  id: number;

  @CreateDateColumn({ name: "created_at" })
  createdAt: Date;

  @UpdateDateColumn({ name: "updated_at" })
  updatedAt: Date;

  @DeleteDateColumn({ name: "deleted_at" })
  deletedAt: Date;
}
`;

const interfaceTemplate = (name: string, Name: string) => `\
import { ID, NotFound } from "../types";
import { ErrorResult, PaginateParameter, PaginateResult, PaginateSort } from "./helper";

export interface ${Name}Output {
  id: ID;
  createdAt: Date;
  updatedAt: Date;
}

export interface ${Name}ListItem {
  id: ID;
}

export interface ${Name}Input {
  // add input fields here
}

export type ${Name}ParamAll = Partial<PaginateSort>;
export type ${Name}ParamUsecase = PaginateParameter;

export interface ${Name}Repository {
  getAll(payload?: ${Name}ParamAll): Promise<[${Name}ListItem[], number]>;
  getById(id: ID): Promise<${Name}Output | NotFound>;
  store(payload: ${Name}Input): Promise<${Name}Output | boolean>;
  updateById(id: ID, payload: ${Name}Input): Promise<${Name}Output | NotFound>;
  deleteById(id: ID): Promise<${Name}Output | NotFound>;
}

export interface ${Name}Usecase {
  getWithPaginate(payload: ${Name}ParamUsecase): Promise<PaginateResult<${Name}ListItem>>;
  getById(id: ID): Promise<${Name}Output | ErrorResult>;
  create(payload: ${Name}Input): Promise<${Name}Output | ErrorResult>;
  updateById(id: ID, payload: ${Name}Input): Promise<${Name}Output | ErrorResult>;
  deleteById(id: ID): Promise<${Name}Output | ErrorResult>;
}
`;

const validateTemplate = (name: string, Name: string, camelName: string) => `\
import { z } from "zod";

export const ${camelName}Validation = () =>
  z.object({
    // add validation fields here
  });
`;

const repositoryTemplate = (name: string, Name: string, camelName: string) => `\
import { DataSource, Repository } from "typeorm";
import {
  ${Name}Input,
  ${Name}ListItem,
  ${Name}Output,
  ${Name}ParamAll,
  ${Name}Repository,
} from "../interfaces/dao/${name}";
import { ${Name} } from "../../data-sources/orm/typeorm/${name}";
import { ID, NotFound } from "../interfaces/types";

class ${Name}RepositoryImpl implements ${Name}Repository {
  private repo: Repository<${Name}>;

  constructor(private dataSource: DataSource) {
    this.repo = dataSource.getRepository(${Name});
  }

  async getAll(payload: ${Name}ParamAll = {}): Promise<[${Name}ListItem[], number]> {
    const [data, total] = await this.repo.findAndCount({
      skip: payload.skip,
      take: payload.limit,
    });
    return [data as ${Name}ListItem[], total];
  }

  async getById(id: ID): Promise<${Name}Output | NotFound> {
    return this.repo.findOne({ where: { id } });
  }

  async store(payload: ${Name}Input): Promise<${Name}Output | boolean> {
    try {
      const entity = this.repo.create({ ...payload });
      return (await this.repo.save(entity)) as ${Name}Output;
    } catch {
      return false;
    }
  }

  async updateById(id: ID, payload: ${Name}Input): Promise<${Name}Output | NotFound> {
    const entity = await this.repo.findOne({ where: { id } });
    if (!entity) return null;
    Object.assign(entity, payload);
    return (await this.repo.save(entity)) as ${Name}Output;
  }

  async deleteById(id: ID): Promise<${Name}Output | NotFound> {
    const entity = await this.repo.findOne({ where: { id } });
    if (!entity) return null;
    await this.repo.softDelete(id);
    return entity as ${Name}Output;
  }
}

export default ${Name}RepositoryImpl;
`;

const usecaseTemplate = (name: string, Name: string, camelName: string) => `\
import { errorResult } from "../helper/error";
import paginateHelper from "../helper/paginate";
import {
  ${Name}Input,
  ${Name}ListItem,
  ${Name}Output,
  ${Name}ParamUsecase,
  ${Name}Repository,
  ${Name}Usecase,
} from "../interfaces/dao/${name}";
import { ErrorResult, PaginateResult } from "../interfaces/dao/helper";
import { ID } from "../interfaces/types";
import { ${camelName}Validation } from "../validate/${name}-validate";

class ${Name}UsecasesImpl implements ${Name}Usecase {
  constructor(private ${camelName}Repository: ${Name}Repository) {}

  async getWithPaginate({ limit, page }: ${Name}ParamUsecase): Promise<PaginateResult<${Name}ListItem>> {
    const [data, total] = await this.${camelName}Repository.getAll({
      limit,
      skip: limit * (page - 1),
    });
    return paginateHelper<${Name}ListItem>({ data, total, filterTotal: total, limit, page });
  }

  async getById(id: ID): Promise<${Name}Output | ErrorResult> {
    const result = await this.${camelName}Repository.getById(id);
    if (!result) return errorResult("${Name} not found", "validation");
    return result;
  }

  async create(payload: ${Name}Input): Promise<${Name}Output | ErrorResult> {
    const validation = ${camelName}Validation().safeParse(payload);
    if (!validation.success) return errorResult(validation.error.message, "validation");

    const result = await this.${camelName}Repository.store(validation.data);
    if (!result) return errorResult("Failed to create ${camelName}");
    return result as ${Name}Output;
  }

  async updateById(id: ID, payload: ${Name}Input): Promise<${Name}Output | ErrorResult> {
    const validation = ${camelName}Validation().safeParse(payload);
    if (!validation.success) return errorResult(validation.error.message, "validation");

    const result = await this.${camelName}Repository.updateById(id, validation.data);
    if (!result) return errorResult("${Name} not found", "validation");
    return result;
  }

  async deleteById(id: ID): Promise<${Name}Output | ErrorResult> {
    const result = await this.${camelName}Repository.deleteById(id);
    if (!result) return errorResult("${Name} not found", "validation");
    return result;
  }
}

export default ${Name}UsecasesImpl;
`;

const controllerTemplate = (name: string, Name: string, camelName: string) => `\
import { Request, Response } from "express";
import { ${Name}Usecase } from "../../../domain/interfaces/dao/${name}";
import { ErrorResult } from "../../../domain/interfaces/dao/helper";

const isErrorResult = (result: unknown): result is ErrorResult =>
  Boolean(result && typeof result === "object" && "error" in result && "message" in result);

const parseId = (id: string) => {
  const parsed = Number(id);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
};

class ${Name}Controller {
  constructor(protected ${camelName}Usecase: ${Name}Usecase) {}

  public async getAll(req: Request, res: Response) {
    const page = Number(req.query.page || 1);
    const limit = Number(req.query.limit || 10);
    const result = await this.${camelName}Usecase.getWithPaginate({ page, limit });
    return res.json(result);
  }

  public async getById(req: Request, res: Response) {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ message: "Valid ${camelName} id is required", error: "validation" });

    const result = await this.${camelName}Usecase.getById(id);
    if (isErrorResult(result)) return res.status(404).json(result);
    return res.json(result);
  }

  public async create(req: Request, res: Response) {
    const result = await this.${camelName}Usecase.create(req.body);
    if (isErrorResult(result)) return res.status(400).json(result);
    return res.status(201).json(result);
  }

  public async updateById(req: Request, res: Response) {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ message: "Valid ${camelName} id is required", error: "validation" });

    const result = await this.${camelName}Usecase.updateById(id, req.body);
    if (isErrorResult(result)) return res.status(400).json(result);
    return res.json(result);
  }

  public async deleteById(req: Request, res: Response) {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ message: "Valid ${camelName} id is required", error: "validation" });

    const result = await this.${camelName}Usecase.deleteById(id);
    if (isErrorResult(result)) return res.status(400).json(result);
    return res.json(result);
  }
}

export default ${Name}Controller;
`;

const routesTemplate = (name: string, Name: string, camelName: string) => `\
import express from "express";
import ${Name}Controller from "../controller/${name}-controller";
import { CtrlParamRouter } from "../../../domain/helper/route-helper";
import authorization from "../middleware/authorization";

const ${Name}Routes = (ctrlFactory: CtrlParamRouter<${Name}Controller>) => {
  const route = express.Router();
  const auth = authorization();

  route.get("/", auth.authorize(), ctrlFactory.action("getAll"));
  route.get("/:id", auth.authorize(), ctrlFactory.action("getById"));
  route.post("/", auth.authorize(), ctrlFactory.action("create"));
  route.put("/:id", auth.authorize(), ctrlFactory.action("updateById"));
  route.delete("/:id", auth.authorize(), ctrlFactory.action("deleteById"));

  return route;
};

export default ${Name}Routes;
`;

const wiringInstructions = (name: string, Name: string, camelName: string) => `\
── bootstrap.ts ────────────────────────────────────────────────────────────────
Add imports:
  import ${Name}RepositoryImpl from "./domain/repositories/${name}-repository-impl";
  import ${Name}UsecasesImpl from "./domain/usecases/${name}-usecases-impl";
  import ${Name}Controller from "./infrastructure/adapter/controller/${name}-controller";

Add inside bootstrap():
  const ${camelName}Repository = new ${Name}RepositoryImpl(sqlDatasource);
  const ${camelName}Usecase = new ${Name}UsecasesImpl(${camelName}Repository);

Add to controllers object:
  ${camelName}Controller: new ${Name}Controller(${camelName}Usecase),

── express.ts ───────────────────────────────────────────────────────────────────
Add imports:
  import ${Name}Controller from "../controller/${name}-controller";
  import ${Name}Routes from "../routes/${name}-routes";

Add to requireControllers interface:
  ${camelName}Controller: ${Name}Controller;

Add inside setupExpress():
  const ${camelName}Controller = AdapterCtrl(controllers.${camelName}Controller);
  app.use("/api/v1/${name}", ${Name}Routes(${camelName}Controller));
`;

// ── Command ───────────────────────────────────────────────────────────────────

export default class GenerateResource extends Command {
  static description = "Scaffold a new CRUD resource across all architecture layers";

  static args = {
    name: Args.string({
      description: "Resource name in kebab-case (e.g. product, work-order)",
      required: true,
    }),
  };

  async run() {
    const { args } = await this.parse(GenerateResource);
    const name = args.name.toLowerCase();
    const Name = toPascal(name);
    const camelName = toCamel(name);
    const timestamp = Date.now();
    const root = path.resolve(__dirname, "../../../../../");

    this.log(`\nGenerating resource: ${Name}\n`);

    write(`${root}/src/tools/db/migration/${timestamp}-${Name}.ts`, migrationTemplate(name, Name, timestamp));
    write(`${root}/src/data-sources/orm/typeorm/${name}.ts`, entityTemplate(name, Name));
    write(`${root}/src/domain/interfaces/dao/${name}.ts`, interfaceTemplate(name, Name));
    write(`${root}/src/domain/validate/${name}-validate.ts`, validateTemplate(name, Name, camelName));
    write(`${root}/src/domain/repositories/${name}-repository-impl.ts`, repositoryTemplate(name, Name, camelName));
    write(`${root}/src/domain/usecases/${name}-usecases-impl.ts`, usecaseTemplate(name, Name, camelName));
    write(`${root}/src/infrastructure/adapter/controller/${name}-controller.ts`, controllerTemplate(name, Name, camelName));
    write(`${root}/src/infrastructure/adapter/routes/${name}-routes.ts`, routesTemplate(name, Name, camelName));

    this.log(`\n✓ 8 files created. Wire them up:\n`);
    this.log(wiringInstructions(name, Name, camelName));
  }
}
```

- [ ] **Step 2: Verify TypeScript compiles**

```bash
pnpm build
```

Expected: no errors.

- [ ] **Step 3: Smoke test — generate a `product` resource**

```bash
pnpm cli generate:resource product
```

Expected console output:
```
Generating resource: Product

  created  src/tools/db/migration/<timestamp>-Product.ts
  created  src/data-sources/orm/typeorm/product.ts
  created  src/domain/interfaces/dao/product.ts
  created  src/domain/validate/product-validate.ts
  created  src/domain/repositories/product-repository-impl.ts
  created  src/domain/usecases/product-usecases-impl.ts
  created  src/infrastructure/adapter/controller/product-controller.ts
  created  src/infrastructure/adapter/routes/product-routes.ts

✓ 8 files created. Wire them up:
...
```

- [ ] **Step 4: Verify generated files compile**

```bash
pnpm build
```

Expected: no errors (the generated boilerplate is valid TypeScript).

- [ ] **Step 5: Clean up smoke-test files**

```bash
rm src/data-sources/orm/typeorm/product.ts
rm src/domain/interfaces/dao/product.ts
rm src/domain/validate/product-validate.ts
rm src/domain/repositories/product-repository-impl.ts
rm src/domain/usecases/product-usecases-impl.ts
rm src/infrastructure/adapter/controller/product-controller.ts
rm src/infrastructure/adapter/routes/product-routes.ts
rm src/tools/db/migration/*-Product.ts
```

---

## Self-Review

**Spec coverage:**
- `generate:resource <name>` → Task 2 ✓
- All 8 boilerplate files (migration, entity, interface, validate, repo, usecase, controller, routes) → Task 2 templates ✓
- Wiring instructions printed (not auto-applied, safest default) → `wiringInstructions()` function ✓
- kebab-case / PascalCase / camelCase conversion → `toPascal` / `toCamel` helpers ✓
- oclif entry point + package.json config → Task 1 ✓

**Placeholder scan:** No TBDs in command or template code. The generated files contain `// add input fields here` and `// add validation fields here` — these are intentional placeholder comments inside *generated output*, not in the plan itself, and are correct since field definitions are resource-specific.

**Type consistency:** All template function signatures use `(name, Name, camelName)` consistently. The `root` path resolves from `__dirname` which is `src/cli/commands/generate/` — five `../` levels up reaches project root. ✓
