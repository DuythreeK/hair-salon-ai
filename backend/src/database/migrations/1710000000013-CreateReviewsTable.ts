import {
  MigrationInterface,
  QueryRunner,
  Table,
  TableForeignKey,
  TableUnique,
  TableCheck,
} from 'typeorm';

export class CreateReviewsTable1710000000013 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.createTable(
      new Table({
        name: 'reviews',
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
            name: 'rating',
            type: 'int',
            isNullable: false,
          },
          {
            name: 'comment',
            type: 'text',
            isNullable: true,
          },
          {
            name: 'createdAt',
            type: 'timestamp',
            isNullable: false,
            default: 'CURRENT_TIMESTAMP',
          },
        ],
        uniques: [
          new TableUnique({
            name: 'UQ_reviews_appointmentId',
            columnNames: ['appointmentId'],
          }),
        ],
        foreignKeys: [
          new TableForeignKey({
            name: 'FK_reviews_appointmentId',
            columnNames: ['appointmentId'],
            referencedTableName: 'appointments',
            referencedColumnNames: ['id'],
            onDelete: 'RESTRICT',
            onUpdate: 'CASCADE',
          }),
          new TableForeignKey({
            name: 'FK_reviews_customerId',
            columnNames: ['customerId'],
            referencedTableName: 'customers',
            referencedColumnNames: ['id'],
            onDelete: 'RESTRICT',
            onUpdate: 'CASCADE',
          }),
          new TableForeignKey({
            name: 'FK_reviews_staffId',
            columnNames: ['staffId'],
            referencedTableName: 'staffs',
            referencedColumnNames: ['id'],
            onDelete: 'RESTRICT',
            onUpdate: 'CASCADE',
          }),
        ],
        checks: [
          new TableCheck({
            name: 'CHK_reviews_rating',
            expression: '`rating` BETWEEN 1 AND 5',
          }),
        ],
      }),
      true,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable('reviews');
  }
}
