import { Request, Response } from "express";
import { ErrorResult } from "../../../domain/interfaces/dao/helper";
import { UserUsecase } from "../../../domain/interfaces/dao/user";
import { createBearerToken } from "../../security/jwt";

const isErrorResult = (result: unknown): result is ErrorResult => {
  return Boolean(
    result &&
      typeof result === "object" &&
      "error" in result &&
      "message" in result
  );
};

class AuthController {
  constructor(protected userUsecase: UserUsecase) {}

  public async login(req: Request, res: Response) {
    const user = await this.userUsecase.authenticate(req.body);

    if (isErrorResult(user)) {
      return res.status(401).json(user);
    }

    const { token, expiresIn } = createBearerToken({
      sub: user.id,
      username: user.username,
      permissions: user.permissions ?? [],
    });

    return res.json({
      tokenType: "Bearer",
      accessToken: token,
      expiresIn,
      user: {
        id: user.id,
        username: user.username,
      },
    });
  }

  public validateToken(req: Request, res: Response) {
    return res.json(Boolean(req.auth));
  }

  public async identifyToken(req: Request, res: Response) {
    const userId = req.auth?.userId;

    if (!userId) {
      return res.status(401).json({
        message: "Unauthorized",
        error: "validation",
      });
    }

    const user = await this.userUsecase.getById(userId);

    if (isErrorResult(user)) {
      return res.status(404).json(user);
    }

    return res.json({
      id: user.id,
      email: user.email,
      username: user.username,
      profile: user.profile || null,
    });
  }
}

export default AuthController;
