import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
  Index,
} from 'typeorm';
import { Customer } from '../../customers/entities/customer.entity';
import { ChatSenderRole } from '../../common/enums/chat-sender-role.enum';

@Entity('chat_messages')
@Index('IDX_chat_messages_customer_session_created', [
  'customerId',
  'sessionId',
  'createdAt',
])
export class ChatMessage {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true })
  id: string;

  @Column({ type: 'bigint', unsigned: true, nullable: false })
  customerId: string;

  @Column({ type: 'varchar', length: 36, nullable: false })
  sessionId: string;

  @Column({ type: 'varchar', length: 20, nullable: false })
  senderRole: ChatSenderRole;

  @Column({ type: 'text', nullable: false })
  content: string;

  @CreateDateColumn({ type: 'timestamp', nullable: false })
  createdAt: Date;

  @ManyToOne(() => Customer, (customer) => customer.chatMessages, {
    onDelete: 'CASCADE',
    onUpdate: 'CASCADE',
    nullable: false,
  })
  @JoinColumn({
    name: 'customerId',
    foreignKeyConstraintName: 'FK_chat_messages_customerId',
  })
  customer: Customer;
}
