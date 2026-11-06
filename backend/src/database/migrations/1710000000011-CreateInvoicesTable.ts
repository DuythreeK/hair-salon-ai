import {
  MigrationInterface,
  QueryRunner,
  Table,
  TableForeignKey,
  TableUnique,
} from 'typeorm';

export class CreateInvoicesTable1710000000011 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.createTable(
      new Table({
        name: 'invoices',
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
            name: 'appointmentId',
            type: 'bigint',
            unsigned: true,
            isNullable: false,
          },
          {
            name: 'amount',
            type: 'decimal',
            precision: 10,
            scale: 2,
            isNullable: false,
          },
          {
            name: 'paymentMethod',
            type: 'enum',
            enum: ['CASH', 'MOMO', 'VNPAY', 'CREDIT_CARD'],
            isNullable: false,
          },
          {
            name: 'paymentStatus',
            type: 'enum',
            enum: ['UNPAID', 'PAID', 'REFUNDED'],
            isNullable: false,
            default: "'UNPAID'",
          },
          {
            name: 'paidAt',
            type: 'timestamp',
            isNullable: true,
          },
        ],
        uniques: [
          new TableUnique({
            name: 'UQ_invoices_appointmentId',
            columnNames: ['appointmentId'],
          }),
        ],
        foreignKeys: [
          new TableForeignKey({
            name: 'FK_invoices_appointmentId',
            columnNames: ['appointmentId'],
            referencedTableName: 'appointments',
            referencedColumnNames: ['id'],
            onDelete: 'RESTRICT',
            onUpdate: 'CASCADE',
          }),
        ],
      }),
      true,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable('invoices');
  }
}
