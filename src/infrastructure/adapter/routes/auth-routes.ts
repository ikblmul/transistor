import express from "express";
import AuthController from "../controller/auth-controller";
import { CtrlParamRouter } from "../../../domain/helper/route-helper";
import authorization from "../middleware/authorization";

const AuthRoutes = (ctrlFactory: CtrlParamRouter<AuthController>) => {
  const route = express.Router();
  const auth = authorization();

  route.post("/login", ctrlFactory.action("login"));
  route.post("/validate-token", auth.authorize(), ctrlFactory.action("validateToken"));
  route.post("/identify-token", auth.authorize(), ctrlFactory.action("identifyToken"));

  return route;
};

export default AuthRoutes;
