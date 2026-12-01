import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateServiceImagesTable1710000000019
  implements MigrationInterface
{
  name = 'CreateServiceImagesTable1710000000019';

  public async up(queryRunner: QueryRunner): Promise<void> {
    const hasTable = await queryRunner.hasTable('service_images');
    if (!hasTable) {
      await queryRunner.query(`
        CREATE TABLE \`service_images\` (
          \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
          \`serviceId\` BIGINT UNSIGNED NOT NULL,
          \`imageUrl\` VARCHAR(500) NOT NULL,
          \`isPrimary\` TINYINT(1) NOT NULL DEFAULT 0,
          \`sortOrder\` INT NOT NULL DEFAULT 0,
          \`createdAt\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
          PRIMARY KEY (\`id\`),
          INDEX \`IDX_service_images_serviceId_sortOrder\` (\`serviceId\`, \`sortOrder\`),
          CONSTRAINT \`FK_service_images_serviceId\`
            FOREIGN KEY (\`serviceId\`) REFERENCES \`services\`(\`id\`)
            ON DELETE CASCADE ON UPDATE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
      `);

      // Sao chép ảnh đại diện hiện có từ bảng services vào service_images (isPrimary = 1)
      await queryRunner.query(`
        INSERT INTO \`service_images\` (\`serviceId\`, \`imageUrl\`, \`isPrimary\`, \`sortOrder\`)
        SELECT \`id\`, \`imageUrl\`, 1, 0
        FROM \`services\`
        WHERE \`imageUrl\` IS NOT NULL AND TRIM(\`imageUrl\`) <> ''
      `);
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    const hasTable = await queryRunner.hasTable('service_images');
    if (hasTable) {
      await queryRunner.query('DROP TABLE `service_images`');
    }
  }
}
