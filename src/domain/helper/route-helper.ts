import { Request, Response } from "express";
import { TypeOfClassMethod } from "../interfaces/dao/helper";
import UserController from "../../infrastructure/adapter/controller/user-controller";

type userCtrl = keyof UserController;

export const AdapterCtrl = <T extends unknown>(controller: T) => {
  return {
    action: (method: keyof T) => {
      return async (req: Request, res: Response) => {
        try {
          // @ts-ignore
          await controller[method].call(controller, req, res);
        } catch (error) {
          res.status(500).json({
            message: "Internal server error",
            error: "error",
          });
        }
      };
    },
  };
};

export type CtrlParamRouter<TCtrl> = ReturnType<typeof AdapterCtrl<TCtrl>>;
