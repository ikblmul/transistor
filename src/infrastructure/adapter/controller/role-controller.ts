import { Request, Response } from "express";
import { RoleUsecase } from "../../../domain/interfaces/dao/role";
import { ErrorResult } from "../../../domain/interfaces/dao/helper";

const isErrorResult = (result: unknown): result is ErrorResult =>
  Boolean(result && typeof result === "object" && "error" in result && "message" in result);

const parseId = (id: string) => {
  const parsed = Number(id);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
};

class RoleController {
  constructor(protected roleUsecase: RoleUsecase) {}

  public async getById(req: Request, res: Response) {
    const id = parseId(req.params.id);
    if (!id)
      return res.status(400).json({ message: "Valid role id is required", error: "validation" });

    const result = await this.roleUsecase.getById(id);
    if (isErrorResult(result)) return res.status(404).json(result);
    return res.json(result);
  }

  public async getAll(req: Request, res: Response) {
    const page = Number(req.query.page || 1);
    const limit = Number(req.query.limit || 10);
    const result = await this.roleUsecase.getWithPaginate({ page, limit });
    return res.json(result);
  }

  public async create(req: Request, res: Response) {
    const result = await this.roleUsecase.create(req.body);
    if (isErrorResult(result)) return res.status(400).json(result);
    return res.status(201).json(result);
  }

  public async updateById(req: Request, res: Response) {
    const id = parseId(req.params.id);
    if (!id)
      return res.status(400).json({ message: "Valid role id is required", error: "validation" });

    const result = await this.roleUsecase.updateById(id, req.body);
    if (isErrorResult(result)) return res.status(400).json(result);
    return res.json(result);
  }

  public async deleteById(req: Request, res: Response) {
    const id = parseId(req.params.id);
    if (!id)
      return res.status(400).json({ message: "Valid role id is required", error: "validation" });

    const result = await this.roleUsecase.deleteById(id);
    if (isErrorResult(result)) return res.status(400).json(result);
    return res.json(result);
  }
}

export default RoleController;
