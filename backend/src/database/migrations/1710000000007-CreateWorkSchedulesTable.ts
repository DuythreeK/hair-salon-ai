import {
  MigrationInterface,
  QueryRunner,
  Table,
  TableForeignKey,
  TableIndex,
  TableCheck,
} from 'typeorm';

export class CreateWorkSchedulesTable1710000000007 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.createTable(
      new Table({
        name: 'work_schedules',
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
            name: 'workDate',
            type: 'date',
            isNullable: false,
          },
          {
            name: 'startTime',
            type: 'time',
            isNullable: false,
          },
          {
            name: 'endTime',
            type: 'time',
            isNullable: false,
          },
          {
            name: 'status',
            type: 'varchar',
            length: '20',
            isNullable: false,
            default: "'AVAILABLE'",
          },
        ],
        foreignKeys: [
          new TableForeignKey({
            name: 'FK_work_schedules_staffId',
            columnNames: ['staffId'],
            referencedTableName: 'staffs',
            referencedColumnNames: ['id'],
            onDelete: 'CASCADE',
            onUpdate: 'CASCADE',
          }),
        ],
        indices: [
          new TableIndex({
            name: 'IDX_work_schedules_date_staff',
            columnNames: ['workDate', 'staffId'],
          }),
        ],
        checks: [
          new TableCheck({
            name: 'CHK_work_schedules_time',
            expression: '`endTime` > `startTime`',
          }),
        ],
      }),
      true,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable('work_schedules');
  }
}
