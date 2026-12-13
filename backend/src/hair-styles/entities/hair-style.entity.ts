import { Entity, PrimaryGeneratedColumn, Column, OneToMany } from 'typeorm';
import { GenderCategory } from '../../common/enums/gender-category.enum';
import { StaffSkill } from '../../staff-skills/entities/staff-skill.entity';
import { Appointment } from '../../appointments/entities/appointment.entity';
import { AITryOnResult } from '../../ai-try-on-results/entities/ai-try-on-result.entity';

@Entity('hair_styles')
export class HairStyle {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true })
  id: string;

  @Column({ type: 'varchar', length: 150, nullable: false })
  name: string;

  @Column({ type: 'varchar', length: 20, nullable: false })
  genderCategory: GenderCategory;

  @Column({ type: 'varchar', length: 255, nullable: true })
  description: string | null;

  @Column({ type: 'varchar', length: 255, nullable: false })
  imageUrl: string;

  @Column({ type: 'varchar', length: 80, nullable: true })
  styleType: string | null;

  @Column({ type: 'varchar', length: 20, nullable: true, default: 'MEDIUM' })
  lengthCategory: string | null;

  @Column({ type: 'text', nullable: true })
  relatedServiceIds: string | null;

  @Column({ type: 'tinyint', width: 1, nullable: false, default: 1 })
  isActive: number;

  @OneToMany(() => StaffSkill, (staffSkill) => staffSkill.hairStyle)
  staffSkills: StaffSkill[];

  @OneToMany(() => Appointment, (appointment) => appointment.hairStyle)
  appointments: Appointment[];

  @OneToMany(() => AITryOnResult, (result) => result.hairStyle)
  aiTryOnResults: AITryOnResult[];
}
