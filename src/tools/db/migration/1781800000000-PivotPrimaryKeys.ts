import { MigrationInterface, QueryRunner } from "typeorm";

export class PivotPrimaryKeys1781800000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "role_permission" ADD CONSTRAINT "PK_role_permission" PRIMARY KEY ("role_id", "permission_id")`
    );
    await queryRunner.query(
      `ALTER TABLE "user_role" ADD CONSTRAINT "PK_user_role" PRIMARY KEY ("user_id", "role_id")`
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "user_role" DROP CONSTRAINT "PK_user_role"`);
    await queryRunner.query(`ALTER TABLE "role_permission" DROP CONSTRAINT "PK_role_permission"`);
  }
}
