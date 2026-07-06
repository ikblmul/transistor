import "reflect-metadata";
import AppDataSource from "../ormconfig";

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

  // Clear existing data before reseeding
  await dataSource.query(`DELETE FROM "role_permission"`);
  await dataSource.query(`DELETE FROM "permission"`);

  const permissionIds: number[] = [];
  for (const name of permissions) {
    const result = await dataSource.query(
      `INSERT INTO "permission" ("name") VALUES ($1) ON CONFLICT ("name") DO UPDATE SET "name" = EXCLUDED."name" RETURNING "id"`,
      [name]
    );
    if (!result[0]) throw new Error(`Failed to upsert permission: ${name}`);
    permissionIds.push(result[0].id);
  }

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

  await dataSource.query(`DELETE FROM "role_permission" WHERE "role_id" = $1`, [roleId]);
  for (const permId of permissionIds) {
    await dataSource.query(
      `INSERT INTO "role_permission" ("role_id", "permission_id") VALUES ($1, $2)`,
      [roleId, permId]
    );
  }

  console.log(`Permissions seeded: ${permissions.join(", ")}`);
  console.log(`Role "admin" assigned all permissions.`);

  await dataSource.destroy();
};

seed().catch(async (error) => {
  console.error("Seed failed:", error);
  if (AppDataSource.isInitialized) await AppDataSource.destroy();
  process.exit(1);
});
