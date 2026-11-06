import {
  MigrationInterface,
  QueryRunner,
  TableColumn,
  TableForeignKey,
} from 'typeorm';

/**
 * Đồng bộ schema với tài liệu thiết kế (Tuần 1):
 * - invoices: bỏ cột paymentMethod (phương thức lưu theo từng Payment)
 * - payments: bỏ cột paidAt
 * - reviews : thêm cột serviceId + FK tới services
 */
export class AlignSchemaWithDesign1710000000015 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropColumn('invoices', 'paymentMethod');
    await queryRunner.dropColumn('payments', 'paidAt');

    await queryRunner.addColumn(
      'reviews',
      new TableColumn({
        name: 'serviceId',
        type: 'bigint',
        unsigned: true,
        isNullable: false,
      }),
    );
    await queryRunner.createForeignKey(
      'reviews',
      new TableForeignKey({
        name: 'FK_reviews_serviceId',
        columnNames: ['serviceId'],
        referencedTableName: 'services',
        referencedColumnNames: ['id'],
        onDelete: 'RESTRICT',
        onUpdate: 'CASCADE',
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropForeignKey('reviews', 'FK_reviews_serviceId');
    await queryRunner.dropColumn('reviews', 'serviceId');

    await queryRunner.addColumn(
      'payments',
      new TableColumn({
        name: 'paidAt',
        type: 'timestamp',
        isNullable: false,
        default: 'CURRENT_TIMESTAMP',
      }),
    );
    await queryRunner.addColumn(
      'invoices',
      new TableColumn({
        name: 'paymentMethod',
        type: 'enum',
        enum: ['CASH', 'MOMO', 'VNPAY', 'CREDIT_CARD'],
        isNullable: false,
        default: "'CASH'",
      }),
    );
  }
}
