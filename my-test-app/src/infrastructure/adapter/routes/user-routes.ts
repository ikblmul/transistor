import express from "express";
import UserController from "../controller/user-controller";
import { CtrlParamRouter } from "../../../domain/helper/route-helper";
import authorization from "../middleware/authorization";

const UserRoutes = (ctrlFactory: CtrlParamRouter<UserController>) => {
  const route = express.Router();
  const auth = authorization();

  route.get("/", auth.authorize(), ctrlFactory.action("getAll"));
  route.get("/:id", auth.authorize(), ctrlFactory.action("getById"));
  route.post("/", auth.authorize(), ctrlFactory.action("create"));
  route.put("/:id", auth.authorize(), ctrlFactory.action("updateById"));
  route.delete("/:id", auth.authorize(), ctrlFactory.action("deleteById"));

  return route;
};

export default UserRoutes;
