import { Express } from "express";
import { DataSource } from "typeorm";
import setupExpress, { requireControllers } from "./infrastructure/adapter/webserver/express";
import { IEventHandler } from "./domain/interfaces/messaging";

interface InputBootstrap {
  sqlDatasource: DataSource;
  appExpress: Express;
}

interface BootstrapResult {
  eventHandlers: IEventHandler[];
}

const bootstrap = ({ appExpress, sqlDatasource }: InputBootstrap): BootstrapResult => {
  // wire repositories → usecases → controllers here
  // const exampleRepository = new ExampleRepositoryImpl(sqlDatasource);
  // const exampleUsecase    = new ExampleUsecasesImpl(exampleRepository);

  const controllers: requireControllers = {
    // exampleController: new ExampleController(exampleUsecase),
  };

  setupExpress(appExpress, controllers);

  const eventHandlers: IEventHandler[] = [
    // new ExampleHandler(),
  ];

  return { eventHandlers };
};

export default bootstrap;
