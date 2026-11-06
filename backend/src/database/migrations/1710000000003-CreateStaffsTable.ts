import {
  MigrationInterface,
  QueryRunner,
  Table,
  TableForeignKey,
  TableUnique,
} from 'typeorm';

export class CreateStaffsTable1710000000003 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.createTable(
      new Table({
        name: 'staffs',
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
            name: 'userId',
            type: 'bigint',
            unsigned: true,
            isNullable: false,
          },
          {
            name: 'bio',
            type: 'varchar',
            length: '255',
            isNullable: true,
          },
          {
            name: 'experienceYears',
            type: 'int',
            isNullable: false,
            default: 0,
          },
          {
            name: 'ratingAvg',
            type: 'decimal',
            precision: 3,
            scale: 2,
            isNullable: false,
            default: 5.00,
          },
          {
            name: 'isActive',
            type: 'int',
            isNullable: false,
            default: 1,
          },
        ],
        uniques: [
          new TableUnique({
            name: 'UQ_staffs_userId',
            columnNames: ['userId'],
          }),
        ],
        foreignKeys: [
          new TableForeignKey({
            name: 'FK_staffs_userId',
            columnNames: ['userId'],
            referencedTableName: 'users',
            referencedColumnNames: ['id'],
            onDelete: 'CASCADE',
            onUpdate: 'CASCADE',
          }),
        ],
      }),
      true,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable('staffs');
  }
}
