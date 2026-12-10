import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  OneToOne,
  ManyToOne,
  JoinColumn,
  Check,
} from 'typeorm';
import { Appointment } from '../../appointments/entities/appointment.entity';
import { Customer } from '../../customers/entities/customer.entity';
import { Staff } from '../../staffs/entities/staff.entity';
import { Service } from '../../services/entities/service.entity';

@Entity('reviews')
@Check('CHK_reviews_rating', '`rating` BETWEEN 1 AND 5')
export class Review {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true })
  id: string;

  @Column({ type: 'bigint', unsigned: true, unique: true, nullable: false })
  appointmentId: string;

  @Column({ type: 'bigint', unsigned: true, nullable: false })
  customerId: string;

  @Column({ type: 'bigint', unsigned: true, nullable: false })
  staffId: string;

  @Column({ type: 'bigint', unsigned: true, nullable: false })
  serviceId: string;

  @Column({ type: 'int', nullable: false })
  rating: number;

  @Column({ type: 'int', nullable: true, default: 5 })
  staffRating: number | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  tags: string | null;

  @Column({ type: 'text', nullable: true })
  comment: string | null;

  @Column({ type: 'tinyint', width: 1, nullable: false, default: 0 })
  isHidden: number;

  @CreateDateColumn({ type: 'timestamp', nullable: false })
  createdAt: Date;

  @OneToOne(() => Appointment, (appointment) => appointment.review, {
    onDelete: 'RESTRICT',
    onUpdate: 'CASCADE',
    nullable: false,
  })
  @JoinColumn({
    name: 'appointmentId',
    foreignKeyConstraintName: 'FK_reviews_appointmentId',
  })
  appointment: Appointment;

  @ManyToOne(() => Customer, (customer) => customer.reviews, {
    onDelete: 'RESTRICT',
    onUpdate: 'CASCADE',
    nullable: false,
  })
  @JoinColumn({
    name: 'customerId',
    foreignKeyConstraintName: 'FK_reviews_customerId',
  })
  customer: Customer;

  @ManyToOne(() => Staff, (staff) => staff.reviews, {
    onDelete: 'RESTRICT',
    onUpdate: 'CASCADE',
    nullable: false,
  })
  @JoinColumn({
    name: 'staffId',
    foreignKeyConstraintName: 'FK_reviews_staffId',
  })
  staff: Staff;

  @ManyToOne(() => Service, (service) => service.reviews, {
    onDelete: 'RESTRICT',
    onUpdate: 'CASCADE',
    nullable: false,
  })
  @JoinColumn({
    name: 'serviceId',
    foreignKeyConstraintName: 'FK_reviews_serviceId',
  })
  service: Service;
}
