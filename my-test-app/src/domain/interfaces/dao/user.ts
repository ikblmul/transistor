import { ID, NotFound, SomethingWrong } from "../types";
import {
  PaginateResult,
  PaginateParameter,
  ErrorResult,
  PaginateSort,
} from "./helper";

export interface UserOutput {
  id: ID;
  email?: string | null;
  username: string;
  password: string;
  createdAt?: Date;
  updatedAt?: Date;
  profile?: ProfileOutput | null;
  roles?: { permissions?: { name: string }[] }[];
  permissions?: string[];
}

export interface UserInput {
  //   id: ID;
  email?: string | null;
  username: string;
  password: string;
  profile?: ProfileInput;
  roleIds?: number[];
}

export interface UserUpdateInput {
  email?: string | null;
  username: string;
  password?: string;
  profile?: ProfileInput;
}

export interface ProfileInput {
  fullName: string;
  department: string;
  title: string;
  phoneNumber?: string | null;
  note?: string | null;
}

export interface ProfileOutput extends ProfileInput {
  id: ID;
  userId: ID;
}

export interface UserAuthenticateInput {
  identity?: string;
  email?: string;
  username?: string;
  password: string;
  rememberMe?: string;
}

export type UserInputWithoutPass = Omit<UserOutput, "password">;

// Repositories Contract

export interface UserParam {
  search?: string;
}

export type UserParamAll = Partial<
  UserParam & PaginateSort & { keyOnly: (keyof UserOutput)[] }
>;
export type UserParamUsecase = UserParam & PaginateParameter;
export interface UserRepository {
  getById(id: ID): Promise<UserOutput | NotFound>;
  getByUsername(username: string): Promise<UserOutput | NotFound>;
  getByEmail(email: string): Promise<UserOutput | NotFound>;
  getByUsernameOrEmail(identity: string): Promise<UserOutput | NotFound>;
  getAll(payload?: UserParamAll): Promise<[UserOutput[], number]>;
  updateById(id: ID, payload: UserUpdateInput): Promise<UserOutput | NotFound>;
  store(payload: UserInput): Promise<UserOutput | SomethingWrong>;
  hasUniqueUsername(username: string, id: ID): Promise<boolean>;
  hasUniqueEmail(email: string, id: ID): Promise<boolean>;
  deleteById(id: ID): Promise<UserOutput | NotFound>;
}

// Usercases Contract

export interface UserUsecase {
  getById(id: ID): Promise<UserOutput | ErrorResult>;
  authenticate(
    payload: UserAuthenticateInput,
  ): Promise<UserOutput | ErrorResult>;
  getWithPaginate(
    payload: UserParamUsecase,
  ): Promise<PaginateResult<UserInputWithoutPass>>;
  create(payload: UserInput): Promise<UserOutput | ErrorResult>;
  updateById(id: ID, payload: UserUpdateInput): Promise<UserOutput | ErrorResult>;
  deleteById(id: ID): Promise<UserOutput | ErrorResult>;
}
