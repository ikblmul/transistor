import { Express } from "express";
import { DataSource } from "typeorm";
import UserRepositoryImpl from "./domain/repositories/user-repository-impl";
import UserUsercasesImpl from "./domain/usecases/user-usecases-impl";
import RoleRepositoryImpl from "./domain/repositories/role-repository-impl";
import RoleUsecasesImpl from "./domain/usecases/role-usecases-impl";
import express, { requireControllers } from "./infrastructure/adapter/webserver/express";
import AuthController from "./infrastructure/adapter/controller/auth-controller";
import UserController from "./infrastructure/adapter/controller/user-controller";
import RoleController from "./infrastructure/adapter/controller/role-controller";
import { UserRegisteredHandler } from "./domain/events/handlers/user-registered-handler";
import { IEventHandler } from "./domain/interfaces/messaging";

interface InputBootstrap {
  sqlDatasource: DataSource;
  appExpress: Express;
}

interface BootstrapResult {
  eventHandlers: IEventHandler[];
}

const bootstrap = ({ appExpress, sqlDatasource }: InputBootstrap): BootstrapResult => {
  const userRepository = new UserRepositoryImpl(sqlDatasource);
  const roleRepository = new RoleRepositoryImpl(sqlDatasource);

  const userUsecase = new UserUsercasesImpl(userRepository);
  const roleUsecase = new RoleUsecasesImpl(roleRepository);

  const controllers: requireControllers = {
    authController: new AuthController(userUsecase),
    userController: new UserController(userUsecase),
    roleController: new RoleController(roleUsecase),
  };

  express(appExpress, controllers);

  const eventHandlers: IEventHandler[] = [
    new UserRegisteredHandler(),
    // add more handlers here
  ];

  return { eventHandlers };
};

export default bootstrap;
