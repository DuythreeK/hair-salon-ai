import {
  MigrationInterface,
  QueryRunner,
  TableColumn,
  TableForeignKey,
  TableIndex,
} from 'typeorm';

export class EnhanceAITryOnResultsTable1710000000017
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    const table = await queryRunner.getTable('ai_try_on_results');
    if (!table) {
      return;
    }

    // 1. Cho phép resultImageUrl nhận giá trị NULL khi đang PENDING / PROCESSING / FAILED
    const resultImgCol = table.findColumnByName('resultImageUrl');
    if (resultImgCol && !resultImgCol.isNullable) {
      await queryRunner.changeColumn(
        'ai_try_on_results',
        'resultImageUrl',
        new TableColumn({
          name: 'resultImageUrl',
          type: 'varchar',
          length: '255',
          isNullable: true,
        }),
      );
    }

    // 2. Thêm cột status
    if (!(await queryRunner.hasColumn('ai_try_on_results', 'status'))) {
      await queryRunner.addColumn(
        'ai_try_on_results',
        new TableColumn({
          name: 'status',
          type: 'varchar',
          length: '20',
          isNullable: false,
          default: "'PENDING'",
        }),
      );
    }

    // 3. Thêm cột consentGiven và consentAt
    if (!(await queryRunner.hasColumn('ai_try_on_results', 'consentGiven'))) {
      await queryRunner.addColumn(
        'ai_try_on_results',
        new TableColumn({
          name: 'consentGiven',
          type: 'tinyint',
          width: 1,
          isNullable: false,
          default: 1,
        }),
      );
    }

    if (!(await queryRunner.hasColumn('ai_try_on_results', 'consentAt'))) {
      await queryRunner.addColumn(
        'ai_try_on_results',
        new TableColumn({
          name: 'consentAt',
          type: 'timestamp',
          isNullable: true,
        }),
      );
    }

    // 4. Thêm cột processingTimeMs, cost, errorMessage, isSaved, updatedAt
    if (!(await queryRunner.hasColumn('ai_try_on_results', 'processingTimeMs'))) {
      await queryRunner.addColumn(
        'ai_try_on_results',
        new TableColumn({
          name: 'processingTimeMs',
          type: 'int',
          unsigned: true,
          isNullable: true,
        }),
      );
    }

    if (!(await queryRunner.hasColumn('ai_try_on_results', 'cost'))) {
      await queryRunner.addColumn(
        'ai_try_on_results',
        new TableColumn({
          name: 'cost',
          type: 'decimal',
          precision: 10,
          scale: 4,
          isNullable: true,
        }),
      );
    }

    if (!(await queryRunner.hasColumn('ai_try_on_results', 'errorMessage'))) {
      await queryRunner.addColumn(
        'ai_try_on_results',
        new TableColumn({
          name: 'errorMessage',
          type: 'varchar',
          length: '255',
          isNullable: true,
        }),
      );
    }

    if (!(await queryRunner.hasColumn('ai_try_on_results', 'isSaved'))) {
      await queryRunner.addColumn(
        'ai_try_on_results',
        new TableColumn({
          name: 'isSaved',
          type: 'tinyint',
          width: 1,
          isNullable: false,
          default: 0,
        }),
      );
    }

    if (!(await queryRunner.hasColumn('ai_try_on_results', 'updatedAt'))) {
      await queryRunner.addColumn(
        'ai_try_on_results',
        new TableColumn({
          name: 'updatedAt',
          type: 'timestamp',
          isNullable: false,
          default: 'CURRENT_TIMESTAMP',
          onUpdate: 'CURRENT_TIMESTAMP',
        }),
      );
    }

    // 5. Cập nhật khóa ngoại customerId sang ON DELETE CASCADE
    const refreshedTable = await queryRunner.getTable('ai_try_on_results');
    const existingCustomerFk = refreshedTable?.foreignKeys.find(
      (fk) =>
        fk.name === 'FK_ai_try_on_results_customerId' ||
        fk.columnNames.includes('customerId'),
    );
    if (existingCustomerFk && existingCustomerFk.onDelete !== 'CASCADE') {
      await queryRunner.dropForeignKey('ai_try_on_results', existingCustomerFk);
      await queryRunner.createForeignKey(
        'ai_try_on_results',
        new TableForeignKey({
          name: 'FK_ai_try_on_results_customerId',
          columnNames: ['customerId'],
          referencedTableName: 'customers',
          referencedColumnNames: ['id'],
          onDelete: 'CASCADE',
          onUpdate: 'CASCADE',
        }),
      );
    }

    // 6. Tạo Index phục vụ truy vấn lịch sử và kiểm tra quota
    const latestTable = await queryRunner.getTable('ai_try_on_results');
    const hasCustomerCreatedIdx = latestTable?.indices.some(
      (idx) => idx.name === 'IDX_ai_try_on_customer_created',
    );
    if (!hasCustomerCreatedIdx) {
      await queryRunner.createIndex(
        'ai_try_on_results',
        new TableIndex({
          name: 'IDX_ai_try_on_customer_created',
          columnNames: ['customerId', 'createdAt'],
        }),
      );
    }

    const hasStatusIdx = latestTable?.indices.some(
      (idx) => idx.name === 'IDX_ai_try_on_status',
    );
    if (!hasStatusIdx) {
      await queryRunner.createIndex(
        'ai_try_on_results',
        new TableIndex({
          name: 'IDX_ai_try_on_status',
          columnNames: ['status'],
        }),
      );
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    const table = await queryRunner.getTable('ai_try_on_results');
    if (!table) {
      return;
    }

    if (table.indices.some((idx) => idx.name === 'IDX_ai_try_on_status')) {
      await queryRunner.dropIndex('ai_try_on_results', 'IDX_ai_try_on_status');
    }

    if (
      table.indices.some((idx) => idx.name === 'IDX_ai_try_on_customer_created')
    ) {
      await queryRunner.dropIndex(
        'ai_try_on_results',
        'IDX_ai_try_on_customer_created',
      );
    }

    const columnsToRemove = [
      'updatedAt',
      'isSaved',
      'errorMessage',
      'cost',
      'processingTimeMs',
      'consentAt',
      'consentGiven',
      'status',
    ];

    for (const col of columnsToRemove) {
      if (await queryRunner.hasColumn('ai_try_on_results', col)) {
        await queryRunner.dropColumn('ai_try_on_results', col);
      }
    }
  }
}

