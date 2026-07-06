import { ID, NotFound } from "../types";
import { ErrorResult, PaginateParameter, PaginateResult, PaginateSort } from "./helper";

export interface PermissionOutput {
  id: ID;
  name: string;
}

export interface RoleOutput {
  id: ID;
  name: string;
  permissions?: PermissionOutput[];
}

export interface RoleListItem {
  id: ID;
  name: string;
}

export interface RoleInput {
  roleName: string;
  permissionsId: number[];
}

export type RoleParamAll = Partial<PaginateSort>;
export type RoleParamUsecase = PaginateParameter;

export interface RoleRepository {
  getAll(payload?: RoleParamAll): Promise<[RoleListItem[], number]>;
  getById(id: ID): Promise<RoleOutput | NotFound>;
  store(payload: RoleInput): Promise<RoleOutput | boolean>;
  updateById(id: ID, payload: RoleInput): Promise<RoleOutput | NotFound>;
  deleteById(id: ID): Promise<RoleOutput | NotFound>;
  hasUsers(id: ID): Promise<boolean>;
  permissionsExist(ids: number[]): Promise<boolean>;
}

export interface RoleUsecase {
  getWithPaginate(payload: RoleParamUsecase): Promise<PaginateResult<RoleListItem>>;
  getById(id: ID): Promise<RoleOutput | ErrorResult>;
  create(payload: RoleInput): Promise<RoleOutput | ErrorResult>;
  updateById(id: ID, payload: RoleInput): Promise<RoleOutput | ErrorResult>;
  deleteById(id: ID): Promise<RoleOutput | ErrorResult>;
}
