import { errorResult } from "../helper/error";
import paginateHelper from "../helper/paginate";
import {
  RoleInput,
  RoleListItem,
  RoleOutput,
  RoleParamUsecase,
  RoleRepository,
  RoleUsecase,
} from "../interfaces/dao/role";
import { ErrorResult, PaginateResult } from "../interfaces/dao/helper";
import { ID } from "../interfaces/types";
import { roleValidation } from "../validate/role-validate";

class RoleUsecasesImpl implements RoleUsecase {
  constructor(private roleRepository: RoleRepository) {}

  async getWithPaginate({ limit, page }: RoleParamUsecase): Promise<PaginateResult<RoleListItem>> {
    const [data, total] = await this.roleRepository.getAll({
      limit,
      skip: limit * (page - 1),
    });

    return paginateHelper<RoleListItem>({ data, total, filterTotal: total, limit, page });
  }

  async getById(id: ID): Promise<RoleOutput | ErrorResult> {
    const role = await this.roleRepository.getById(id);
    if (!role) return errorResult("Role not found", "validation");
    return role;
  }

  async create(payload: RoleInput): Promise<RoleOutput | ErrorResult> {
    const validation = roleValidation().safeParse(payload);
    if (!validation.success) return errorResult(validation.error.message, "validation");

    const permissionsExist = await this.roleRepository.permissionsExist(
      validation.data.permissionsId
    );
    if (!permissionsExist) return errorResult("One or more permissions not found", "validation");

    const role = await this.roleRepository.store(validation.data);
    if (!role) return errorResult("Failed to create role");

    return role as RoleOutput;
  }

  async updateById(id: ID, payload: RoleInput): Promise<RoleOutput | ErrorResult> {
    const validation = roleValidation().safeParse(payload);
    if (!validation.success) return errorResult(validation.error.message, "validation");

    const permissionsExist = await this.roleRepository.permissionsExist(
      validation.data.permissionsId
    );
    if (!permissionsExist) return errorResult("One or more permissions not found", "validation");

    const role = await this.roleRepository.updateById(id, validation.data);
    if (!role) return errorResult("Role not found", "validation");

    return role;
  }

  async deleteById(id: ID): Promise<RoleOutput | ErrorResult> {
    const hasUsers = await this.roleRepository.hasUsers(id);
    if (hasUsers)
      return errorResult("Cannot delete role: users are assigned to this role", "validation");

    const role = await this.roleRepository.deleteById(id);
    if (!role) return errorResult("Role not found", "validation");

    return role;
  }
}

export default RoleUsecasesImpl;
