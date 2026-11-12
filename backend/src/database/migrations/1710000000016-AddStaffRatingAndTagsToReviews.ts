import {
  MigrationInterface,
  QueryRunner,
  TableColumn,
} from 'typeorm';

export class AddStaffRatingAndTagsToReviews1710000000016
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    const hasStaffRating = await queryRunner.hasColumn('reviews', 'staffRating');
    if (!hasStaffRating) {
      await queryRunner.addColumn(
        'reviews',
        new TableColumn({
          name: 'staffRating',
          type: 'int',
          isNullable: true,
          default: 5,
        }),
      );
    }

    const hasTags = await queryRunner.hasColumn('reviews', 'tags');
    if (!hasTags) {
      await queryRunner.addColumn(
        'reviews',
        new TableColumn({
          name: 'tags',
          type: 'varchar',
          length: '255',
          isNullable: true,
        }),
      );
    }

    const hasServiceRating = await queryRunner.hasColumn('services', 'ratingAvg');
    if (!hasServiceRating) {
      await queryRunner.addColumn(
        'services',
        new TableColumn({
          name: 'ratingAvg',
          type: 'decimal',
          precision: 3,
          scale: 2,
          isNullable: false,
          default: 5.0,
        }),
      );
      await queryRunner.addColumn(
        'services',
        new TableColumn({
          name: 'reviewCount',
          type: 'int',
          isNullable: false,
          default: 0,
        }),
      );
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    if (await queryRunner.hasColumn('reviews', 'tags')) {
      await queryRunner.dropColumn('reviews', 'tags');
    }
    if (await queryRunner.hasColumn('reviews', 'staffRating')) {
      await queryRunner.dropColumn('reviews', 'staffRating');
    }
    if (await queryRunner.hasColumn('services', 'reviewCount')) {
      await queryRunner.dropColumn('services', 'reviewCount');
    }
    if (await queryRunner.hasColumn('services', 'ratingAvg')) {
      await queryRunner.dropColumn('services', 'ratingAvg');
    }
  }
}

