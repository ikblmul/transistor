import { DataSource, In, Repository } from "typeorm";
import {
  RoleInput,
  RoleListItem,
  RoleOutput,
  RoleParamAll,
  RoleRepository,
} from "../interfaces/dao/role";
import { Role } from "../../data-sources/orm/typeorm/role";
import { Permission } from "../../data-sources/orm/typeorm/permission";
import { ID, NotFound } from "../interfaces/types";

class RoleRepositoryImpl implements RoleRepository {
  private roleRepo: Repository<Role>;
  private permRepo: Repository<Permission>;

  constructor(private dataSource: DataSource) {
    this.roleRepo = dataSource.getRepository(Role);
    this.permRepo = dataSource.getRepository(Permission);
  }

  async getAll(payload: RoleParamAll = {}): Promise<[RoleListItem[], number]> {
    const [roles, total] = await this.roleRepo.findAndCount({
      skip: payload.skip,
      take: payload.limit,
    });
    return [roles as RoleListItem[], total];
  }

  async getById(id: ID): Promise<RoleOutput | NotFound> {
    return this.roleRepo.findOne({
      where: { id },
      relations: { permissions: true },
    });
  }

  async store(payload: RoleInput): Promise<RoleOutput | boolean> {
    try {
      return await this.dataSource.transaction(async (manager) => {
        const roleRepo = manager.getRepository(Role);
        const permRepo = manager.getRepository(Permission);

        const permissions = await permRepo.findBy({ id: In(payload.permissionsId) });
        const role = roleRepo.create({ name: payload.roleName, permissions });
        const saved = await roleRepo.save(role);

        return (await roleRepo.findOne({
          where: { id: saved.id },
          relations: { permissions: true },
        })) as RoleOutput;
      });
    } catch {
      return false;
    }
  }

  async updateById(id: ID, payload: RoleInput): Promise<RoleOutput | NotFound> {
    try {
      return await this.dataSource.transaction(async (manager) => {
        const roleRepo = manager.getRepository(Role);
        const permRepo = manager.getRepository(Permission);

        const role = await roleRepo.findOne({ where: { id }, relations: { permissions: true } });
        if (!role) return null;

        const permissions = await permRepo.findBy({ id: In(payload.permissionsId) });
        role.name = payload.roleName;
        role.permissions = permissions;
        await roleRepo.save(role);

        return (await roleRepo.findOne({
          where: { id },
          relations: { permissions: true },
        })) as RoleOutput;
      });
    } catch {
      return null;
    }
  }

  async deleteById(id: ID): Promise<RoleOutput | NotFound> {
    const role = await this.roleRepo.findOne({
      where: { id },
      relations: { permissions: true },
    });
    if (!role) return null;

    await this.roleRepo.delete(id);
    return role as RoleOutput;
  }

  async hasUsers(id: ID): Promise<boolean> {
    const count = await this.roleRepo
      .createQueryBuilder("role")
      .innerJoin("role.users", "user")
      .where("role.id = :id", { id })
      .getCount();
    return count > 0;
  }

  async permissionsExist(ids: number[]): Promise<boolean> {
    if (ids.length === 0) return false;
    const count = await this.permRepo.countBy({ id: In(ids) });
    return count === ids.length;
  }
}

export default RoleRepositoryImpl;
