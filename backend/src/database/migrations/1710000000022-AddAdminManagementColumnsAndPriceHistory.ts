import {
  MigrationInterface,
  QueryRunner,
  Table,
  TableColumn,
  TableForeignKey,
} from 'typeorm';

export class AddAdminManagementColumnsAndPriceHistory1710000000022
  implements MigrationInterface
{
  name = 'AddAdminManagementColumnsAndPriceHistory1710000000022';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // 1. staffs: title, specialty, certificates
    if (!(await queryRunner.hasColumn('staffs', 'title'))) {
      await queryRunner.addColumn(
        'staffs',
        new TableColumn({
          name: 'title',
          type: 'varchar',
          length: '100',
          isNullable: true,
        }),
      );
    }
    if (!(await queryRunner.hasColumn('staffs', 'specialty'))) {
      await queryRunner.addColumn(
        'staffs',
        new TableColumn({
          name: 'specialty',
          type: 'varchar',
          length: '255',
          isNullable: true,
        }),
      );
    }
    if (!(await queryRunner.hasColumn('staffs', 'certificates'))) {
      await queryRunner.addColumn(
        'staffs',
        new TableColumn({
          name: 'certificates',
          type: 'varchar',
          length: '500',
          isNullable: true,
        }),
      );
    }

    // 2. hair_styles: styleType, lengthCategory, relatedServiceIds, isActive
    if (!(await queryRunner.hasColumn('hair_styles', 'styleType'))) {
      await queryRunner.addColumn(
        'hair_styles',
        new TableColumn({
          name: 'styleType',
          type: 'varchar',
          length: '80',
          isNullable: true,
        }),
      );
    }
    if (!(await queryRunner.hasColumn('hair_styles', 'lengthCategory'))) {
      await queryRunner.addColumn(
        'hair_styles',
        new TableColumn({
          name: 'lengthCategory',
          type: 'varchar',
          length: '20',
          isNullable: true,
          default: "'MEDIUM'",
        }),
      );
    }
    if (!(await queryRunner.hasColumn('hair_styles', 'relatedServiceIds'))) {
      await queryRunner.addColumn(
        'hair_styles',
        new TableColumn({
          name: 'relatedServiceIds',
          type: 'text',
          isNullable: true,
        }),
      );
    }
    if (!(await queryRunner.hasColumn('hair_styles', 'isActive'))) {
      await queryRunner.addColumn(
        'hair_styles',
        new TableColumn({
          name: 'isActive',
          type: 'tinyint',
          width: 1,
          isNullable: false,
          default: 1,
        }),
      );
    }

    // 3. staff_skills: proficiencyLevel
    if (!(await queryRunner.hasColumn('staff_skills', 'proficiencyLevel'))) {
      await queryRunner.addColumn(
        'staff_skills',
        new TableColumn({
          name: 'proficiencyLevel',
          type: 'varchar',
          length: '30',
          isNullable: false,
          default: "'EXPERT'",
        }),
      );
    }

    // 4. reviews: isHidden
    if (!(await queryRunner.hasColumn('reviews', 'isHidden'))) {
      await queryRunner.addColumn(
        'reviews',
        new TableColumn({
          name: 'isHidden',
          type: 'tinyint',
          width: 1,
          isNullable: false,
          default: 0,
        }),
      );
    }

    // 5. service_price_histories table
    if (!(await queryRunner.hasTable('service_price_histories'))) {
      await queryRunner.createTable(
        new Table({
          name: 'service_price_histories',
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
              name: 'serviceId',
              type: 'bigint',
              unsigned: true,
              isNullable: false,
            },
            {
              name: 'oldPrice',
              type: 'decimal',
              precision: 10,
              scale: 2,
              isNullable: false,
            },
            {
              name: 'newPrice',
              type: 'decimal',
              precision: 10,
              scale: 2,
              isNullable: false,
            },
            {
              name: 'note',
              type: 'varchar',
              length: '255',
              isNullable: true,
            },
            {
              name: 'changedAt',
              type: 'timestamp',
              isNullable: false,
              default: 'CURRENT_TIMESTAMP',
            },
          ],
        }),
        true,
      );

      await queryRunner.createForeignKey(
        'service_price_histories',
        new TableForeignKey({
          name: 'FK_service_price_histories_serviceId',
          columnNames: ['serviceId'],
          referencedTableName: 'services',
          referencedColumnNames: ['id'],
          onDelete: 'CASCADE',
          onUpdate: 'CASCADE',
        }),
      );
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    if (await queryRunner.hasTable('service_price_histories')) {
      await queryRunner.dropTable('service_price_histories', true);
    }
    if (await queryRunner.hasColumn('reviews', 'isHidden')) {
      await queryRunner.dropColumn('reviews', 'isHidden');
    }
    if (await queryRunner.hasColumn('staff_skills', 'proficiencyLevel')) {
      await queryRunner.dropColumn('staff_skills', 'proficiencyLevel');
    }
    for (const col of ['isActive', 'relatedServiceIds', 'lengthCategory', 'styleType']) {
      if (await queryRunner.hasColumn('hair_styles', col)) {
        await queryRunner.dropColumn('hair_styles', col);
      }
    }
    for (const col of ['certificates', 'specialty', 'title']) {
      if (await queryRunner.hasColumn('staffs', col)) {
        await queryRunner.dropColumn('staffs', col);
      }
    }
  }
}
