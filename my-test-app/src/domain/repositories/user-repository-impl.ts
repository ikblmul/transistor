import {
  DataSource,
  In,
  Not,
  Repository,
} from "typeorm";
import {
  UserInput,
  UserOutput,
  UserParamAll,
  UserRepository,
  UserUpdateInput,
} from "../interfaces/dao/user";
import { User } from "../../data-sources/orm/typeorm/user";
import { Profile } from "../../data-sources/orm/typeorm/profile";
import { Role } from "../../data-sources/orm/typeorm/role";
import { ID, NotFound } from "../interfaces/types";

class UserRepositoryImpl implements UserRepository {
  private ormRepo: Repository<User>;

  constructor(public dataSource: DataSource) {
    this.ormRepo = dataSource.getRepository(User);
  }

  async getAll(payload: UserParamAll = {}): Promise<[UserOutput[], number]> {
    const queryBuilder = this.ormRepo
      .createQueryBuilder("user")
      .leftJoinAndSelect("user.profile", "profile");

    payload.skip !== undefined && queryBuilder.skip(payload.skip);
    payload.limit !== undefined && queryBuilder.take(payload.limit);

    if (payload.search) {
      queryBuilder.andWhere("profile.fullName ILIKE :search", {
        search: `%${payload.search}%`,
      });
    }

    return (await queryBuilder.getManyAndCount()) as [UserOutput[], number];
  }

  // // async getAll(): Promise<UserOutput[]> {
  //   return (await this.ormRepo.find({})) as UserOutput[];
  // // }

  async getById(id: ID): Promise<NotFound | UserOutput> {
    return await this.ormRepo.findOne({
      where: {
        id,
      },
      relations: {
        profile: true,
      },
    });
  }

  async getByUsername(username: string): Promise<NotFound | UserOutput> {
    return await this.ormRepo.findOne({
      where: {
        username,
      },
      relations: {
        profile: true,
      },
    });
  }

  async getByEmail(email: string): Promise<NotFound | UserOutput> {
    return await this.ormRepo.findOne({
      where: {
        email,
      },
      relations: {
        profile: true,
      },
    });
  }

  async getByUsernameOrEmail(identity: string): Promise<NotFound | UserOutput> {
    return await this.ormRepo.findOne({
      where: [{ username: identity }, { email: identity }],
      relations: {
        profile: true,
        roles: { permissions: true },
      },
    });
  }

  async updateById(
    id: number,
    { email, username, password, profile }: UserUpdateInput
  ): Promise<NotFound | UserOutput> {
    return await this.dataSource.transaction(async (manager) => {
      const userRepo = manager.getRepository(User);
      const profileRepo = manager.getRepository(Profile);
      const user = await userRepo.findOne({
        where: { id },
        relations: { profile: true },
      });

      if (!user) return null;

      user.email = email || null;
      user.username = username;
      password && (user.password = password);

      const savedUser = await userRepo.save(user);

      if (profile) {
        const currentProfile =
          user.profile ||
          (await profileRepo.findOne({
            where: { userId: id },
          }));

        await profileRepo.save({
          ...currentProfile,
          ...profile,
          userId: id,
        });
      }

      return (await userRepo.findOne({
        where: { id: savedUser.id },
        relations: { profile: true },
      })) as UserOutput;
    });
  }

  async store({
    email,
    username,
    password,
    profile,
    roleIds,
  }: UserInput): Promise<boolean | UserOutput> {
    return await this.dataSource.transaction(async (manager) => {
      const userRepo = manager.getRepository(User);
      const profileRepo = manager.getRepository(Profile);
      const roleRepo = manager.getRepository(Role);
      const user = userRepo.create({
        email: email || null,
        username,
        password,
      });

      if (roleIds && roleIds.length > 0) {
        const roles = await roleRepo.findBy({ id: In(roleIds) });
        if (roles.length !== roleIds.length) return false;
        user.roles = roles;
      }

      const savedUser = await userRepo.save(user);

      if (profile) {
        await profileRepo.save({
          ...profile,
          userId: savedUser.id,
        });
      }

      return (await userRepo.findOne({
        where: { id: savedUser.id },
        relations: { profile: true },
      })) as UserOutput;
    });
  }

  hasUniqueUsername(username: string, id: number): Promise<boolean> {
    return this.ormRepo
      .exist({
        where: {
          username,
          id: Not(id),
        },
      })
      .then((exists) => !exists);
  }

  hasUniqueEmail(email: string, id: number): Promise<boolean> {
    return this.ormRepo
      .exist({
        where: {
          email,
          id: Not(id),
        },
      })
      .then((exists) => !exists);
  }

  async deleteById(id: ID): Promise<UserOutput | NotFound> {
    const user = await this.ormRepo.findOne({
      where: {
        id,
      },
      relations: {
        profile: true,
      },
    });

    if (!user) return null;

    await this.ormRepo.delete(id);

    return user as UserOutput;
  }
}

export default UserRepositoryImpl;
