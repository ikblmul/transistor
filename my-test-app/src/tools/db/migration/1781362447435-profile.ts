import { MigrationInterface, QueryRunner, Table } from "typeorm";

export class Profile1781362447435 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.createTable(
      new Table({
        name: "profile",
        columns: [
          {
            name: "id",
            type: "int",
            isGenerated: true,
            isPrimary: true,
            generationStrategy: "increment",
          },
          {
            name: "userId",
            type: "int",
            isUnique: true,
            isNullable: false,
          },
          {
            name: "fullName",
            type: "varchar",
            length: "100",
            isNullable: false,
          },
          {
            name: "department",
            type: "varchar",
            length: "90",
            isNullable: false,
          },
          {
            name: "title",
            type: "varchar",
            length: "90",
            isNullable: false,
          },
          {
            name: "phoneNumber",
            type: "varchar",
            length: "20",
            isNullable: true,
          },
          {
            name: "note",
            type: "text",
            isNullable: true,
          },
        ],
        foreignKeys: [
          {
            columnNames: ["userId"],
            referencedTableName: "user",
            referencedColumnNames: ["id"],
            onDelete: "CASCADE",
            onUpdate: "CASCADE",
          },
        ],
      })
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable("profile");
  }
}
