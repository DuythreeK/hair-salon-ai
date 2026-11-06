import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  OneToOne,
  JoinColumn,
  OneToMany,
} from 'typeorm';
import { User } from '../../users/entities/user.entity';
import { Appointment } from '../../appointments/entities/appointment.entity';
import { AITryOnResult } from '../../ai-try-on-results/entities/ai-try-on-result.entity';
import { Review } from '../../reviews/entities/review.entity';
import { ChatMessage } from '../../chat-messages/entities/chat-message.entity';

@Entity('customers')
export class Customer {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true })
  id: string;

  @Column({ type: 'bigint', unsigned: true, unique: true, nullable: false })
  userId: string;

  @Column({ type: 'varchar', length: 30, nullable: false, default: 'NORMAL' })
  membershipLevel: string;

  @OneToOne(() => User, (user) => user.customer, {
    onDelete: 'CASCADE',
    onUpdate: 'CASCADE',
  })
  @JoinColumn({ name: 'userId', foreignKeyConstraintName: 'FK_customers_userId' })
  user: User;

  @OneToMany(() => Appointment, (appointment) => appointment.customer)
  appointments: Appointment[];

  @OneToMany(() => AITryOnResult, (result) => result.customer)
  aiTryOnResults: AITryOnResult[];

  @OneToMany(() => Review, (review) => review.customer)
  reviews: Review[];

  @OneToMany(() => ChatMessage, (chatMessage) => chatMessage.customer)
  chatMessages: ChatMessage[];
}
