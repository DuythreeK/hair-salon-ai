import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
  OneToMany,
  OneToOne,
  Index,
  Check,
} from 'typeorm';
import { Customer } from '../../customers/entities/customer.entity';
import { Staff } from '../../staffs/entities/staff.entity';
import { HairStyle } from '../../hair-styles/entities/hair-style.entity';
import { AppointmentDetail } from '../../appointment-details/entities/appointment-detail.entity';
import { Invoice } from '../../invoices/entities/invoice.entity';
import { Review } from '../../reviews/entities/review.entity';
import { AITryOnResult } from '../../ai-try-on-results/entities/ai-try-on-result.entity';
import { AppointmentStatus } from '../../common/enums/appointment-status.enum';
import { ColumnNumericTransformer } from '../../common/transformers/column-numeric.transformer';

@Entity('appointments')
@Index('IDX_appointments_date_staff', ['appointmentDate', 'staffId'])
@Index('IDX_appointments_status', ['status'])
@Check('CHK_appointments_time', '`endTime` > `startTime`')
export class Appointment {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true })
  id: string;

  @Column({ type: 'bigint', unsigned: true, nullable: false })
  customerId: string;

  @Column({ type: 'bigint', unsigned: true, nullable: false })
  staffId: string;

  @Column({ type: 'bigint', unsigned: true, nullable: true })
  hairStyleId: string | null;

  @Column({ type: 'bigint', unsigned: true, nullable: true })
  aiTryOnResultId: string | null;

  @Column({ type: 'text', nullable: true })
  consultationNote: string | null;

  @Column({ type: 'date', nullable: false })
  appointmentDate: string;

  @Column({ type: 'time', nullable: false })
  startTime: string;

  @Column({ type: 'time', nullable: false })
  endTime: string;

  @Column({
    type: 'decimal',
    precision: 10,
    scale: 2,
    nullable: false,
    transformer: new ColumnNumericTransformer(),
  })
  totalPrice: number;

  @Column({
    type: 'varchar',
    length: 20,
    nullable: false,
    default: AppointmentStatus.PENDING,
  })
  status: AppointmentStatus;

  @Column({
    type: 'tinyint',
    width: 1,
    nullable: false,
    default: 0,
  })
  isNotificationRead: number;

  @CreateDateColumn({ type: 'timestamp', nullable: false })
  createdAt: Date;

  @ManyToOne(() => Customer, (customer) => customer.appointments, {
    onDelete: 'RESTRICT',
    onUpdate: 'CASCADE',
    nullable: false,
  })
  @JoinColumn({ name: 'customerId', foreignKeyConstraintName: 'FK_appointments_customerId' })
  customer: Customer;

  @ManyToOne(() => Staff, (staff) => staff.appointments, {
    onDelete: 'RESTRICT',
    onUpdate: 'CASCADE',
    nullable: false,
  })
  @JoinColumn({ name: 'staffId', foreignKeyConstraintName: 'FK_appointments_staffId' })
  staff: Staff;

  @ManyToOne(() => HairStyle, (hairStyle) => hairStyle.appointments, {
    onDelete: 'RESTRICT',
    onUpdate: 'CASCADE',
    nullable: true,
  })
  @JoinColumn({ name: 'hairStyleId', foreignKeyConstraintName: 'FK_appointments_hairStyleId' })
  hairStyle: HairStyle | null;

  @ManyToOne(() => AITryOnResult, {
    onDelete: 'SET NULL',
    onUpdate: 'CASCADE',
    nullable: true,
  })
  @JoinColumn({
    name: 'aiTryOnResultId',
    foreignKeyConstraintName: 'FK_appointments_aiTryOnResultId',
  })
  aiTryOnResult: AITryOnResult | null;

  @OneToMany(() => AppointmentDetail, (detail) => detail.appointment)
  appointmentDetails: AppointmentDetail[];

  @OneToOne(() => Invoice, (invoice) => invoice.appointment)
  invoice: Invoice;

  @OneToOne(() => Review, (review) => review.appointment)
  review: Review;
}
