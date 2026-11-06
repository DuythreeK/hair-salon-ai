import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { Appointment } from '../../appointments/entities/appointment.entity';
import { Service } from '../../services/entities/service.entity';
import { ColumnNumericTransformer } from '../../common/transformers/column-numeric.transformer';

@Entity('appointment_details')
export class AppointmentDetail {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true })
  id: string;

  @Column({ type: 'bigint', unsigned: true, nullable: false })
  appointmentId: string;

  @Column({ type: 'bigint', unsigned: true, nullable: false })
  serviceId: string;

  @Column({
    type: 'decimal',
    precision: 10,
    scale: 2,
    nullable: false,
    transformer: new ColumnNumericTransformer(),
  })
  priceAtBooking: number;

  @ManyToOne(() => Appointment, (appointment) => appointment.appointmentDetails, {
    onDelete: 'CASCADE',
    onUpdate: 'CASCADE',
    nullable: false,
  })
  @JoinColumn({
    name: 'appointmentId',
    foreignKeyConstraintName: 'FK_appointment_details_appointmentId',
  })
  appointment: Appointment;

  @ManyToOne(() => Service, (service) => service.appointmentDetails, {
    onDelete: 'RESTRICT',
    onUpdate: 'CASCADE',
    nullable: false,
  })
  @JoinColumn({
    name: 'serviceId',
    foreignKeyConstraintName: 'FK_appointment_details_serviceId',
  })
  service: Service;
}
