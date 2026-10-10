import {
  MigrationInterface,
  QueryRunner,
  Table,
  TableForeignKey,
  TableIndex,
  TableCheck,
} from 'typeorm';

export class CreateAppointmentsTable1710000000008 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.createTable(
      new Table({
        name: 'appointments',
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
            name: 'customerId',
            type: 'bigint',
            unsigned: true,
            isNullable: false,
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
            name: 'appointmentDate',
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
            name: 'totalPrice',
            type: 'decimal',
            precision: 10,
            scale: 2,
            isNullable: false,
          },
          {
            name: 'status',
            type: 'varchar',
            length: '20',
            isNullable: false,
            default: "'PENDING'",
          },
          {
            name: 'createdAt',
            type: 'timestamp',
            isNullable: false,
            default: 'CURRENT_TIMESTAMP',
          },
        ],
        foreignKeys: [
          new TableForeignKey({
            name: 'FK_appointments_customerId',
            columnNames: ['customerId'],
            referencedTableName: 'customers',
            referencedColumnNames: ['id'],
            onDelete: 'RESTRICT',
            onUpdate: 'CASCADE',
          }),
          new TableForeignKey({
            name: 'FK_appointments_staffId',
            columnNames: ['staffId'],
            referencedTableName: 'staffs',
            referencedColumnNames: ['id'],
            onDelete: 'RESTRICT',
            onUpdate: 'CASCADE',
          }),
          new TableForeignKey({
            name: 'FK_appointments_hairStyleId',
            columnNames: ['hairStyleId'],
            referencedTableName: 'hair_styles',
            referencedColumnNames: ['id'],
            onDelete: 'RESTRICT',
            onUpdate: 'CASCADE',
          }),
        ],
        indices: [
          new TableIndex({
            name: 'IDX_appointments_date_staff',
            columnNames: ['appointmentDate', 'staffId'],
          }),
          new TableIndex({
            name: 'IDX_appointments_status',
            columnNames: ['status'],
          }),
        ],
        checks: [
          new TableCheck({
            name: 'CHK_appointments_time',
            expression: '`endTime` > `startTime`',
          }),
        ],
      }),
      true,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable('appointments');
  }
}
