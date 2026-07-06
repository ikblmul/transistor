import express, { Express } from "express";
import AuthRoutes from "../routes/auth-routes";
import UserRoutes from "../routes/user-routes";
import RoleRoutes from "../routes/role-routes";
import AuthController from "../controller/auth-controller";
import UserController from "../controller/user-controller";
import RoleController from "../controller/role-controller";
import { AdapterCtrl } from "../../../domain/helper/route-helper";

export interface requireControllers {
  authController: AuthController;
  userController: UserController;
  roleController: RoleController;
}

const setupExpress = (app: Express, controllers: requireControllers) => {
  const authController = AdapterCtrl(controllers.authController);
  const userController = AdapterCtrl(controllers.userController);
  const roleController = AdapterCtrl(controllers.roleController);

  app.use(express.json());
  app.use("/api/v1/auth", AuthRoutes(authController));
  app.use("/api/v1/users", UserRoutes(userController));
  app.use("/api/v1/role", RoleRoutes(roleController));
};

export default setupExpress;
