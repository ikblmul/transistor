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
    const root = path.resolve(__dirname, "../../../../");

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
