import express, { Express } from "express";

export interface requireControllers {
  // register your controllers here
  // exampleController: ExampleController;
}

const setupExpress = (app: Express, controllers: requireControllers) => {
  app.use(express.json());

  // register your routes here
  // app.use("/api/v1/example", ExampleRoutes(AdapterCtrl(controllers.exampleController)));
};

export default setupExpress;
