import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  Unique,
  Check,
} from 'typeorm';
import { Staff } from '../../staffs/entities/staff.entity';
import { HairStyle } from '../../hair-styles/entities/hair-style.entity';
import { Service } from '../../services/entities/service.entity';

@Entity('staff_skills')
@Unique('UQ_staff_skills', ['staffId', 'hairStyleId', 'serviceId'])
@Check('CHK_staff_skills_check_null', '`hairStyleId` IS NOT NULL OR `serviceId` IS NOT NULL')
export class StaffSkill {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true })
  id: string;

  @Column({ type: 'bigint', unsigned: true, nullable: false })
  staffId: string;

  @Column({ type: 'bigint', unsigned: true, nullable: true })
  hairStyleId: string | null;

  @Column({ type: 'bigint', unsigned: true, nullable: true })
  serviceId: string | null;

  @Column({ type: 'varchar', length: 30, nullable: false, default: 'EXPERT' })
  proficiencyLevel: string;

  @ManyToOne(() => Staff, (staff) => staff.staffSkills, {
    onDelete: 'CASCADE',
    onUpdate: 'CASCADE',
    nullable: false,
  })
  @JoinColumn({ name: 'staffId', foreignKeyConstraintName: 'FK_staff_skills_staffId' })
  staff: Staff;

  @ManyToOne(() => HairStyle, (hairStyle) => hairStyle.staffSkills, {
    onDelete: 'RESTRICT',
    onUpdate: 'CASCADE',
    nullable: true,
  })
  @JoinColumn({ name: 'hairStyleId', foreignKeyConstraintName: 'FK_staff_skills_hairStyleId' })
  hairStyle: HairStyle | null;

  @ManyToOne(() => Service, (service) => service.staffSkills, {
    onDelete: 'RESTRICT',
    onUpdate: 'CASCADE',
    nullable: true,
  })
  @JoinColumn({ name: 'serviceId', foreignKeyConstraintName: 'FK_staff_skills_serviceId' })
  service: Service | null;
}
