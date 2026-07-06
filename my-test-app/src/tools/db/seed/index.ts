import "reflect-metadata";
import AppDataSource from "../ormconfig";
import { makeHash } from "../../../domain/helper/hash";

const adminUser = {
  email: "admin@forestraq.local",
  username: "admin",
  password: "admin123",
};

const adminProfile = {
  fullName: "Administrator",
  department: "Information Technology",
  title: "System Administrator",
  phoneNumber: null,
  note: "Default admin account for local testing.",
};

const permissions = [
  "user:create",
  "user:edit",
  "user:delete",
  "user:view",
  "user:viewSelfOnly",
  "worksItem:create",
  "worksItem:edit",
  "worksItem:delete",
  "worksItem:view",
  "worksItem:viewSelfOnly",
];

const seed = async () => {
  const dataSource = AppDataSource.isInitialized
    ? AppDataSource
    : await AppDataSource.initialize();

  const hash = await makeHash(adminUser.password);

  if (hash.error) {
    throw new Error(hash.message as string);
  }

  // Upsert user
  const users = await dataSource.query(
    `
      INSERT INTO "user" ("email", "username", "password")
      VALUES ($1, $2, $3)
      ON CONFLICT ("username")
      DO UPDATE SET
        "email" = EXCLUDED."email",
        "password" = EXCLUDED."password",
        "updatedAt" = now()
      RETURNING "id"
    `,
    [adminUser.email, adminUser.username, hash.password]
  );

  const userId = users[0].id;

  // Upsert profile
  await dataSource.query(
    `
      INSERT INTO "profile" ("userId", "fullName", "department", "title", "phoneNumber", "note")
      VALUES ($1, $2, $3, $4, $5, $6)
      ON CONFLICT ("userId")
      DO UPDATE SET
        "fullName" = EXCLUDED."fullName",
        "department" = EXCLUDED."department",
        "title" = EXCLUDED."title",
        "phoneNumber" = EXCLUDED."phoneNumber",
        "note" = EXCLUDED."note"
    `,
    [userId, adminProfile.fullName, adminProfile.department, adminProfile.title, adminProfile.phoneNumber, adminProfile.note]
  );

  // Upsert permissions
  const permissionIds: number[] = [];
  for (const name of permissions) {
    const result = await dataSource.query(
      `INSERT INTO "permission" ("name") VALUES ($1) ON CONFLICT ("name") DO UPDATE SET "name" = EXCLUDED."name" RETURNING "id"`,
      [name]
    );
    if (!result[0]) throw new Error(`Failed to upsert permission: ${name}`);
    permissionIds.push(result[0].id);
  }

  // Upsert admin role
  const roleResult = await dataSource.query(
    `
      INSERT INTO "role" ("name")
      VALUES ($1)
      ON CONFLICT ("name") DO UPDATE SET "name" = EXCLUDED."name"
      RETURNING "id"
    `,
    ["admin"]
  );
  if (!roleResult[0]) throw new Error("Failed to upsert admin role");
  const roleId = roleResult[0].id;

  // Assign all permissions to admin role (replace)
  await dataSource.query(`DELETE FROM "role_permission" WHERE "role_id" = $1`, [roleId]);
  for (const permId of permissionIds) {
    await dataSource.query(
      `INSERT INTO "role_permission" ("role_id", "permission_id") VALUES ($1, $2)`,
      [roleId, permId]
    );
  }

  // Assign admin role to admin user (replace)
  await dataSource.query(`DELETE FROM "user_role" WHERE "user_id" = $1`, [userId]);
  await dataSource.query(
    `INSERT INTO "user_role" ("user_id", "role_id") VALUES ($1, $2)`,
    [userId, roleId]
  );

  console.log("Seed completed: admin user, profile, permissions, and role are ready.");
  console.log(`Username: ${adminUser.username}`);
  console.log(`Password: ${adminUser.password}`);
  console.log(`Permissions seeded: ${permissions.join(", ")}`);

  await dataSource.destroy();
};

seed().catch(async (error) => {
  console.error("Seed failed:", error);
  if (AppDataSource.isInitialized) await AppDataSource.destroy();
  process.exit(1);
});
