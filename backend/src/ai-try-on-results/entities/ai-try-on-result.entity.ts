import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { Customer } from '../../customers/entities/customer.entity';
import { HairStyle } from '../../hair-styles/entities/hair-style.entity';

@Entity('ai_try_on_results')
export class AITryOnResult {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true })
  id: string;

  @Column({ type: 'bigint', unsigned: true, nullable: false })
  customerId: string;

  @Column({ type: 'varchar', length: 255, nullable: false })
  originalImageUrl: string;

  @Column({ type: 'bigint', unsigned: true, nullable: false })
  hairStyleId: string;

  @Column({ type: 'varchar', length: 255, nullable: false })
  resultImageUrl: string;

  @CreateDateColumn({ type: 'timestamp', nullable: false })
  createdAt: Date;

  @ManyToOne(() => Customer, (customer) => customer.aiTryOnResults, {
    onDelete: 'RESTRICT',
    onUpdate: 'CASCADE',
    nullable: false,
  })
  @JoinColumn({
    name: 'customerId',
    foreignKeyConstraintName: 'FK_ai_try_on_results_customerId',
  })
  customer: Customer;

  @ManyToOne(() => HairStyle, (hairStyle) => hairStyle.aiTryOnResults, {
    onDelete: 'RESTRICT',
    onUpdate: 'CASCADE',
    nullable: false,
  })
  @JoinColumn({
    name: 'hairStyleId',
    foreignKeyConstraintName: 'FK_ai_try_on_results_hairStyleId',
  })
  hairStyle: HairStyle;
}
