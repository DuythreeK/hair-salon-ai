import {
  MigrationInterface,
  QueryRunner,
  Table,
  TableForeignKey,
  TableUnique,
  TableCheck,
} from 'typeorm';

export class CreateStaffSkillsTable1710000000006 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.createTable(
      new Table({
        name: 'staff_skills',
        columns: [
          {
            name: 'id',
            type: 'bigint',
            unsigned: true,
            isPrimary: true,
            isGenerated: true,
            generationStrategy: 'increment',
          },
          {
            name: 'staffId',
            type: 'bigint',
            unsigned: true,
            isNullable: false,
          },
          {
            name: 'hairStyleId',
            type: 'bigint',
            unsigned: true,
            isNullable: true,
          },
          {
            name: 'serviceId',
            type: 'bigint',
            unsigned: true,
            isNullable: true,
          },
        ],
        uniques: [
          new TableUnique({
            name: 'UQ_staff_skills',
            columnNames: ['staffId', 'hairStyleId', 'serviceId'],
          }),
        ],
        foreignKeys: [
          new TableForeignKey({
            name: 'FK_staff_skills_staffId',
            columnNames: ['staffId'],
            referencedTableName: 'staffs',
            referencedColumnNames: ['id'],
            onDelete: 'CASCADE',
            onUpdate: 'CASCADE',
          }),
          new TableForeignKey({
            name: 'FK_staff_skills_hairStyleId',
            columnNames: ['hairStyleId'],
            referencedTableName: 'hair_styles',
            referencedColumnNames: ['id'],
            onDelete: 'RESTRICT',
            onUpdate: 'CASCADE',
          }),
          new TableForeignKey({
            name: 'FK_staff_skills_serviceId',
            columnNames: ['serviceId'],
            referencedTableName: 'services',
            referencedColumnNames: ['id'],
            onDelete: 'RESTRICT',
            onUpdate: 'CASCADE',
          }),
        ],
        checks: [
          new TableCheck({
            name: 'CHK_staff_skills_check_null',
            expression: '`hairStyleId` IS NOT NULL OR `serviceId` IS NOT NULL',
          }),
        ],
      }),
      true,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable('staff_skills');
  }
}
