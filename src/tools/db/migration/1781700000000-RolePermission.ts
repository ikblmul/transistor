import { MigrationInterface, QueryRunner, Table } from "typeorm";

export class RolePermission1781700000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.createTable(
      new Table({
        name: "role",
        columns: [
          {
            name: "id",
            type: "int",
            isGenerated: true,
            isPrimary: true,
            generationStrategy: "increment",
          },
          {
            name: "name",
            type: "varchar",
            length: "100",
            isUnique: true,
            isNullable: false,
          },
        ],
      })
    );

    await queryRunner.createTable(
      new Table({
        name: "permission",
        columns: [
          {
            name: "id",
            type: "int",
            isGenerated: true,
            isPrimary: true,
            generationStrategy: "increment",
          },
          {
            name: "name",
            type: "varchar",
            length: "100",
            isUnique: true,
            isNullable: false,
          },
          {
            name: "display_name",
            type: "varchar",
            length: "150",
            isNullable: false,
          },
        ],
      })
    );

    await queryRunner.createTable(
      new Table({
        name: "role_permission",
        columns: [
          {
            name: "role_id",
            type: "int",
            isNullable: false,
          },
          {
            name: "permission_id",
            type: "int",
            isNullable: false,
          },
        ],
        foreignKeys: [
          {
            columnNames: ["role_id"],
            referencedTableName: "role",
            referencedColumnNames: ["id"],
            onDelete: "CASCADE",
            onUpdate: "CASCADE",
          },
          {
            columnNames: ["permission_id"],
            referencedTableName: "permission",
            referencedColumnNames: ["id"],
            onDelete: "CASCADE",
            onUpdate: "CASCADE",
          },
        ],
      })
    );

    await queryRunner.createTable(
      new Table({
        name: "user_role",
        columns: [
          {
            name: "user_id",
            type: "int",
            isNullable: false,
          },
          {
            name: "role_id",
            type: "int",
            isNullable: false,
          },
        ],
        foreignKeys: [
          {
            columnNames: ["user_id"],
            referencedTableName: "user",
            referencedColumnNames: ["id"],
            onDelete: "CASCADE",
            onUpdate: "CASCADE",
          },
          {
            columnNames: ["role_id"],
            referencedTableName: "role",
            referencedColumnNames: ["id"],
            onDelete: "CASCADE",
            onUpdate: "CASCADE",
          },
        ],
      })
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable("user_role");
    await queryRunner.dropTable("role_permission");
    await queryRunner.dropTable("permission");
    await queryRunner.dropTable("role");
  }
}
