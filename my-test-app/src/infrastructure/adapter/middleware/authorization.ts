import { NextFunction, Request, Response } from "express";
import {
  getBearerToken,
  verifyBearerToken,
} from "../../security/jwt";

type Permission = string | string[];

const normalizePermissions = (permissions: Permission = "") => {
  if (Array.isArray(permissions)) return permissions;

  return permissions ? [permissions] : [];
};

const unauthorized = (res: Response, message = "Unauthorized") => {
  return res.status(401).json({
    message,
    error: "validation",
  });
};

const resolveUserFromToken = (req: Request, res: Response) => {
  const token = getBearerToken(req.headers.authorization);

  if (!token) return unauthorized(res, "Unauthorized");

  const result = verifyBearerToken(token);

  if (!result.valid || !result.payload) {
    return unauthorized(res, "Invalid token");
  }

  const userId = Number(result.payload.sub);

  if (!userId) return unauthorized(res, "Invalid token payload");

  const tokenPermissions = Array.isArray(result.payload.permissions)
    ? (result.payload.permissions as string[])
    : [];

  req.auth = {
    userId,
    email: String(result.payload.email || ""),
    username: String(result.payload.username || ""),
    permissions: tokenPermissions,
  };

  req.headers["user-id"] = String(userId);

  return null;
};

const hasValidPermissions = (permissions: string[]) => {
  if (!permissions.length) return true;

  // Role and permission tables are not available yet. Keep the extension point
  // here so route-level calls can be upgraded without changing route shape.
  return false;
};

const authorization = () => {
  return {
    authorize: (permissions: Permission = "") => {
      return (req: Request, res: Response, next: NextFunction) => {
        const errorResponse = resolveUserFromToken(req, res);

        if (errorResponse) return errorResponse;

        req.auth = {
          ...req.auth!,
          permissions: normalizePermissions(permissions),
        };

        return next();
      };
    },

    can: (userId?: number, permissions: Permission = "") => {
      if (!userId) return false;

      return hasValidPermissions(normalizePermissions(permissions));
    },
  };
};

export default authorization;
