import {
  UserInput,
  UserAuthenticateInput,
  UserInputWithoutPass,
  UserOutput,
  UserParamAll,
  UserParamUsecase,
  UserRepository,
  UserUpdateInput,
} from "./../interfaces/dao/user";
import { UserUsecase } from "../interfaces/dao/user";
import {
  ErrorResult,
  PaginateResult,
} from "../interfaces/dao/helper";
import { userUpdateValidation, userValidation } from "../validate/user-validate";
import paginateHelper from "../helper/paginate";
import { userAuthenticateValidation } from "../validate/user-validate";
import { makeHash, verifyHash } from "../helper/hash";
import { errorResult } from "../helper/error";

class UserUsercasesImpl implements UserUsecase {
  constructor(public userRepository: UserRepository) {}

  async authenticate(
    payload: UserAuthenticateInput,
  ): Promise<UserOutput | ErrorResult> {
    const validation = userAuthenticateValidation().safeParse(payload);

    if (!validation.success)
      return errorResult(validation.error.message, "validation");

    const identity = validation.data.username;

    if (!identity) return errorResult("username is required");

    const user = await this.userRepository.getByUsernameOrEmail(identity);

    // check if username not Exists
    if (!user) return errorResult("User Not Found", "validation");

    if (!(await verifyHash(user.password, payload.password)))
      return errorResult("password doesn't match", "validation");

    user.permissions = (user.roles ?? [])
      .flatMap((role) => role.permissions ?? [])
      .map((p) => p.name);

    return user;
  }

  async create(payload: UserInput): Promise<UserOutput | ErrorResult> {
    const validation = userValidation().safeParse(payload);

    if (!validation.success) return errorResult(validation.error.message);

    if (await this.userRepository.getByUsername(validation.data.username))
      return errorResult(
        "Username is already in database, pick another username",
        "validation",
      );

    if (
      validation.data.email &&
      (await this.userRepository.getByEmail(validation.data.email))
    )
      return errorResult(
        "Email is already in database, pick another email",
        "validation",
      );

    // hashing password
    const hash = await makeHash(validation.data.password);

    if (hash.error) return errorResult(hash.message as string);

    validation.data.password = hash.password as string;

    // store
    const userStore = await this.userRepository.store(validation.data);

    if (!userStore) return errorResult("something when wrong with store user");

    return userStore as UserOutput;
  }

  async updateById(
    id: number,
    payload: UserUpdateInput,
  ): Promise<UserOutput | ErrorResult> {
    const validation = userUpdateValidation().safeParse(payload);

    if (!validation.success)
      return errorResult(validation.error.message, "validation");

    if (!(await this.userRepository.hasUniqueUsername(validation.data.username, id)))
      return errorResult(
        "Username is already in database, pick another username",
        "validation",
      );

    if (
      validation.data.email &&
      !(await this.userRepository.hasUniqueEmail(validation.data.email, id))
    )
      return errorResult(
        "Email is already in database, pick another email",
        "validation",
      );

    if (validation.data.password) {
      const hash = await makeHash(validation.data.password);

      if (hash.error) return errorResult(hash.message as string);

      validation.data.password = hash.password as string;
    }

    const userUpdate = await this.userRepository.updateById(
      id,
      validation.data,
    );

    if (!userUpdate) return errorResult("User Not Found", "validation");

    return userUpdate as UserOutput;
  }

  async getWithPaginate({
    limit,
    page,
    search,
  }: UserParamUsecase): Promise<PaginateResult<UserInputWithoutPass>> {
    // Default Limit is 10

    let param: UserParamAll = {
      limit: limit,
      skip: limit * (page - 1),
    };

    search && (param.search = search);

    const [data, total] = await this.userRepository.getAll(param);

    return paginateHelper<UserInputWithoutPass>({
      data: data as UserInputWithoutPass[],
      total,
      filterTotal: total,
      limit,
      page,
    });
  }

  async getById(id: number): Promise<UserOutput | ErrorResult> {
    const user = await this.userRepository.getById(id);

    if (!user) return errorResult("User Not Found", "validation");

    return user;
  }

  async deleteById(id: number): Promise<UserOutput | ErrorResult> {
    const user = await this.userRepository.deleteById(id);

    if (!user) return errorResult("User Not Found", "validation");

    return user;
  }
}

export default UserUsercasesImpl;
