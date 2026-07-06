import { MigrationInterface, QueryRunner } from "typeorm";

export class DropPermissionDisplayName1781900000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "permission" DROP COLUMN IF EXISTS "display_name"`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "permission" ADD COLUMN "display_name" varchar(150) NOT NULL DEFAULT ''`);
  }
}
