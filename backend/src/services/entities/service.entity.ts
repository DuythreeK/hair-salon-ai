import { Entity, PrimaryGeneratedColumn, Column, OneToMany } from 'typeorm';
import { StaffSkill } from '../../staff-skills/entities/staff-skill.entity';
import { AppointmentDetail } from '../../appointment-details/entities/appointment-detail.entity';
import { Review } from '../../reviews/entities/review.entity';
import { ServiceImage } from './service-image.entity';
import { ColumnNumericTransformer } from '../../common/transformers/column-numeric.transformer';

@Entity('services')
export class Service {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true })
  id: string;

  @Column({ type: 'varchar', length: 150, nullable: false })
  name: string;

  @Column({ type: 'varchar', length: 50, nullable: true })
  category: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  description: string | null;

  @Column({
    type: 'decimal',
    precision: 10,
    scale: 2,
    nullable: false,
    transformer: new ColumnNumericTransformer(),
  })
  price: number;

  @Column({ type: 'int', nullable: false })
  durationMinutes: number;

  @Column({ type: 'varchar', length: 255, nullable: true })
  imageUrl: string | null;

  @Column({ type: 'int', nullable: false, default: 1 })
  isAvailable: number;

  @Column({
    type: 'decimal',
    precision: 3,
    scale: 2,
    nullable: false,
    default: 5.0,
    transformer: new ColumnNumericTransformer(),
  })
  ratingAvg: number;

  @Column({ type: 'int', nullable: false, default: 0 })
  reviewCount: number;

  @OneToMany(() => StaffSkill, (staffSkill) => staffSkill.service)
  staffSkills: StaffSkill[];

  @OneToMany(() => AppointmentDetail, (detail) => detail.service)
  appointmentDetails: AppointmentDetail[];

  @OneToMany(() => Review, (review) => review.service)
  reviews: Review[];

  @OneToMany(() => ServiceImage, (image) => image.service)
  images: ServiceImage[];
}
