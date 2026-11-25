import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddNotificationReadToAppointments1710000000018
  implements MigrationInterface
{
  name = 'AddNotificationReadToAppointments1710000000018';

  public async up(queryRunner: QueryRunner): Promise<void> {
    const hasColumn = await queryRunner.hasColumn(
      'appointments',
      'isNotificationRead',
    );
    if (!hasColumn) {
      await queryRunner.query(
        'ALTER TABLE `appointments` ADD COLUMN `isNotificationRead` TINYINT(1) NOT NULL DEFAULT 0 AFTER `status`',
      );
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    const hasColumn = await queryRunner.hasColumn(
      'appointments',
      'isNotificationRead',
    );
    if (hasColumn) {
      await queryRunner.query(
        'ALTER TABLE `appointments` DROP COLUMN `isNotificationRead`',
      );
    }
  }
}
