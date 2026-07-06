import { Request, Response } from "express";
import {
  UserInputWithoutPass,
  UserOutput,
  UserUsecase,
} from "../../../domain/interfaces/dao/user";
import { ErrorResult } from "../../../domain/interfaces/dao/helper";

const isErrorResult = (result: unknown): result is ErrorResult => {
  return Boolean(
    result &&
      typeof result === "object" &&
      "error" in result &&
      "message" in result,
  );
};

const parseId = (id: string) => {
  const parsedId = Number(id);

  return Number.isInteger(parsedId) && parsedId > 0 ? parsedId : null;
};

const withoutPassword = (user: UserOutput | UserInputWithoutPass) => {
  const { password, ...safeUser } = user as UserOutput;

  return safeUser;
};

class UserController {
  constructor(protected userUsecase: UserUsecase) {}

  public async getAll(req: Request, res: Response) {
    const page = Number(req.query.page || 1);
    const limit = Number(req.query.limit || 10);
    const search = req.query.search?.toString();
    const users = await this.userUsecase.getWithPaginate({
      page,
      limit,
      search,
    });

    return res.json({
      ...users,
      data: users.data.map(withoutPassword),
    });
  }

  public async getById(req: Request, res: Response) {
    const id = parseId(req.params.id);

    if (!id) {
      return res.status(400).json({
        message: "Valid user id is required",
        error: "validation",
      });
    }

    const user = await this.userUsecase.getById(id);

    if (isErrorResult(user)) return res.status(404).json(user);

    return res.json(withoutPassword(user));
  }

  public async create(req: Request, res: Response) {
    const user = await this.userUsecase.create(req.body);

    if (isErrorResult(user)) return res.status(400).json(user);

    return res.status(201).json(withoutPassword(user));
  }

  public async updateById(req: Request, res: Response) {
    const id = parseId(req.params.id);

    if (!id) {
      return res.status(400).json({
        message: "Valid user id is required",
        error: "validation",
      });
    }

    const user = await this.userUsecase.updateById(id, req.body);

    if (isErrorResult(user)) return res.status(400).json(user);

    return res.json(withoutPassword(user));
  }

  public async deleteById(req: Request, res: Response) {
    const id = parseId(req.params.id);

    if (!id) {
      return res.status(400).json({
        message: "Valid user id is required",
        error: "validation",
      });
    }

    const user = await this.userUsecase.deleteById(id);

    if (isErrorResult(user)) return res.status(404).json(user);

    return res.json(withoutPassword(user));
  }
}

export default UserController;
