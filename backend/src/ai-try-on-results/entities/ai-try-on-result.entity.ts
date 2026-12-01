import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
  Index,
} from 'typeorm';
import { Customer } from '../../customers/entities/customer.entity';
import { HairStyle } from '../../hair-styles/entities/hair-style.entity';
import { AITryOnStatus } from '../../common/enums/ai-try-on-status.enum';
import { ColumnNumericTransformer } from '../../common/transformers/column-numeric.transformer';

@Entity('ai_try_on_results')
@Index('IDX_ai_try_on_customer_created', ['customerId', 'createdAt'])
@Index('IDX_ai_try_on_status', ['status'])
export class AITryOnResult {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true })
  id: string;

  @Column({ type: 'bigint', unsigned: true, nullable: false })
  customerId: string;

  @Column({ type: 'varchar', length: 255, nullable: false })
  originalImageUrl: string;

  @Column({ type: 'bigint', unsigned: true, nullable: false })
  hairStyleId: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  resultImageUrl: string | null;

  @Column({
    type: 'varchar',
    length: 20,
    nullable: false,
    default: AITryOnStatus.PENDING,
  })
  status: AITryOnStatus;

  @Column({ type: 'tinyint', width: 1, nullable: false, default: 1 })
  consentGiven: boolean;

  @Column({ type: 'timestamp', nullable: true })
  consentAt: Date | null;

  @Column({ type: 'int', unsigned: true, nullable: true })
  processingTimeMs: number | null;

  @Column({
    type: 'decimal',
    precision: 10,
    scale: 4,
    nullable: true,
    transformer: new ColumnNumericTransformer(),
  })
  cost: number | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  errorMessage: string | null;

  @Column({ type: 'tinyint', width: 1, nullable: false, default: 0 })
  isSaved: boolean;

  @CreateDateColumn({ type: 'timestamp', nullable: false })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamp', nullable: false })
  updatedAt: Date;

  @ManyToOne(() => Customer, (customer) => customer.aiTryOnResults, {
    onDelete: 'CASCADE',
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
