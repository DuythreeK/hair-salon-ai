import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  OneToOne,
  JoinColumn,
  OneToMany,
} from 'typeorm';
import { User } from '../../users/entities/user.entity';
import { StaffSkill } from '../../staff-skills/entities/staff-skill.entity';
import { WorkSchedule } from '../../work-schedules/entities/work-schedule.entity';
import { Appointment } from '../../appointments/entities/appointment.entity';
import { Review } from '../../reviews/entities/review.entity';
import { ColumnNumericTransformer } from '../../common/transformers/column-numeric.transformer';

@Entity('staffs')
export class Staff {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true })
  id: string;

  @Column({ type: 'bigint', unsigned: true, unique: true, nullable: false })
  userId: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  bio: string | null;

  @Column({ type: 'varchar', length: 100, nullable: true })
  title: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  specialty: string | null;

  @Column({ type: 'varchar', length: 500, nullable: true })
  certificates: string | null;

  @Column({ type: 'int', nullable: false, default: 0 })
  experienceYears: number;

  @Column({
    type: 'decimal',
    precision: 3,
    scale: 2,
    nullable: false,
    default: 5.00,
    transformer: new ColumnNumericTransformer(),
  })
  ratingAvg: number;

  @Column({ type: 'int', nullable: false, default: 1 })
  isActive: number;

  @OneToOne(() => User, (user) => user.staff, {
    onDelete: 'CASCADE',
    onUpdate: 'CASCADE',
  })
  @JoinColumn({ name: 'userId', foreignKeyConstraintName: 'FK_staffs_userId' })
  user: User;

  @OneToMany(() => StaffSkill, (staffSkill) => staffSkill.staff)
  staffSkills: StaffSkill[];

  @OneToMany(() => WorkSchedule, (schedule) => schedule.staff)
  workSchedules: WorkSchedule[];

  @OneToMany(() => Appointment, (appointment) => appointment.staff)
  appointments: Appointment[];

  @OneToMany(() => Review, (review) => review.staff)
  reviews: Review[];
}
