import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  Index,
  Check,
} from 'typeorm';
import { Staff } from '../../staffs/entities/staff.entity';
import { WorkScheduleStatus } from '../../common/enums/work-schedule-status.enum';

@Entity('work_schedules')
@Index('IDX_work_schedules_date_staff', ['workDate', 'staffId'])
@Check('CHK_work_schedules_time', '`endTime` > `startTime`')
export class WorkSchedule {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true })
  id: string;

  @Column({ type: 'bigint', unsigned: true, nullable: false })
  staffId: string;

  @Column({ type: 'date', nullable: false })
  workDate: string;

  @Column({ type: 'time', nullable: false })
  startTime: string;

  @Column({ type: 'time', nullable: false })
  endTime: string;

  @Column({
    type: 'varchar',
    length: 20,
    nullable: false,
    default: WorkScheduleStatus.AVAILABLE,
  })
  status: WorkScheduleStatus;

  @ManyToOne(() => Staff, (staff) => staff.workSchedules, {
    onDelete: 'CASCADE',
    onUpdate: 'CASCADE',
    nullable: false,
  })
  @JoinColumn({ name: 'staffId', foreignKeyConstraintName: 'FK_work_schedules_staffId' })
  staff: Staff;
}
