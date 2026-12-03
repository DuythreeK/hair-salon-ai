import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
  Index,
} from 'typeorm';
import { Service } from './service.entity';

@Entity('service_images')
@Index('IDX_service_images_serviceId_sortOrder', ['serviceId', 'sortOrder'])
export class ServiceImage {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true })
  id: string;

  @Column({ type: 'bigint', unsigned: true, nullable: false })
  serviceId: string;

  @Column({ type: 'varchar', length: 500, nullable: false })
  imageUrl: string;

  @Column({ type: 'tinyint', width: 1, nullable: false, default: 0 })
  isPrimary: number;

  @Column({ type: 'int', nullable: false, default: 0 })
  sortOrder: number;

  @CreateDateColumn({ type: 'timestamp', nullable: false })
  createdAt: Date;

  @ManyToOne(() => Service, (service) => service.images, {
    onDelete: 'CASCADE',
    onUpdate: 'CASCADE',
    nullable: false,
  })
  @JoinColumn({
    name: 'serviceId',
    foreignKeyConstraintName: 'FK_service_images_serviceId',
  })
  service: Service;
}
