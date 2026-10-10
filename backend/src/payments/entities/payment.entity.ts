import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { Invoice } from '../../invoices/entities/invoice.entity';
import { ColumnNumericTransformer } from '../../common/transformers/column-numeric.transformer';

@Entity('payments')
export class Payment {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true })
  id: string;

  @Column({ type: 'bigint', unsigned: true, nullable: false })
  invoiceId: string;

  @Column({
    type: 'decimal',
    precision: 10,
    scale: 2,
    nullable: false,
    transformer: new ColumnNumericTransformer(),
  })
  amount: number;

  @Column({ type: 'varchar', length: 30, nullable: false })
  paymentMethod: string;

  @Column({ type: 'varchar', length: 100, nullable: true })
  transactionCode: string | null;

  @CreateDateColumn({ type: 'timestamp', nullable: false })
  paidAt: Date;

  @ManyToOne(() => Invoice, (invoice) => invoice.payments, {
    onDelete: 'RESTRICT',
    onUpdate: 'CASCADE',
    nullable: false,
  })
  @JoinColumn({
    name: 'invoiceId',
    foreignKeyConstraintName: 'FK_payments_invoiceId',
  })
  invoice: Invoice;
}
