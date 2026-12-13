import { MigrationInterface, QueryRunner, TableColumn } from 'typeorm';

export class AddUserActiveStatus1710000000020 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    const hasIsActive = await queryRunner.hasColumn('users', 'isActive');
    if (!hasIsActive) {
      await queryRunner.addColumn(
        'users',
        new TableColumn({
          name: 'isActive',
          type: 'tinyint',
          width: 1,
          isNullable: false,
          default: 1,
        }),
      );
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    if (await queryRunner.hasColumn('users', 'isActive')) {
      await queryRunner.dropColumn('users', 'isActive');
    }
  }
}
