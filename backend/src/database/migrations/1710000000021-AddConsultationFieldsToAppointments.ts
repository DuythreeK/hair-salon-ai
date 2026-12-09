import { MigrationInterface, QueryRunner, TableColumn, TableForeignKey } from 'typeorm';

export class AddConsultationFieldsToAppointments1710000000021
  implements MigrationInterface
{
  name = 'AddConsultationFieldsToAppointments1710000000021';

  public async up(queryRunner: QueryRunner): Promise<void> {
    const hasConsultationNote = await queryRunner.hasColumn(
      'appointments',
      'consultationNote',
    );
    if (!hasConsultationNote) {
      await queryRunner.addColumn(
        'appointments',
        new TableColumn({
          name: 'consultationNote',
          type: 'text',
          isNullable: true,
        }),
      );
    }

    const hasAiTryOnResultId = await queryRunner.hasColumn(
      'appointments',
      'aiTryOnResultId',
    );
    if (!hasAiTryOnResultId) {
      await queryRunner.addColumn(
        'appointments',
        new TableColumn({
          name: 'aiTryOnResultId',
          type: 'bigint',
          unsigned: true,
          isNullable: true,
        }),
      );

      await queryRunner.createForeignKey(
        'appointments',
        new TableForeignKey({
          name: 'FK_appointments_aiTryOnResultId',
          columnNames: ['aiTryOnResultId'],
          referencedTableName: 'ai_try_on_results',
          referencedColumnNames: ['id'],
          onDelete: 'SET NULL',
          onUpdate: 'CASCADE',
        }),
      );
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    const table = await queryRunner.getTable('appointments');
    const fk = table?.foreignKeys.find(
      (f) => f.name === 'FK_appointments_aiTryOnResultId',
    );
    if (fk) {
      await queryRunner.dropForeignKey('appointments', fk);
    }
    if (await queryRunner.hasColumn('appointments', 'aiTryOnResultId')) {
      await queryRunner.dropColumn('appointments', 'aiTryOnResultId');
    }
    if (await queryRunner.hasColumn('appointments', 'consultationNote')) {
      await queryRunner.dropColumn('appointments', 'consultationNote');
    }
  }
}
