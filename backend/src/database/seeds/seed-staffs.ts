import AppDataSource from '../data-source';
import { User } from '../../users/entities/user.entity';
import { Staff } from '../../staffs/entities/staff.entity';
import { Customer } from '../../customers/entities/customer.entity';
import { HairStyle } from '../../hair-styles/entities/hair-style.entity';
import { StaffSkill } from '../../staff-skills/entities/staff-skill.entity';
import { Appointment } from '../../appointments/entities/appointment.entity';
import { Review } from '../../reviews/entities/review.entity';
import { UserRole } from '../../common/enums/user-role.enum';
import { GenderCategory } from '../../common/enums/gender-category.enum';
import { AppointmentStatus } from '../../common/enums/appointment-status.enum';
import * as bcrypt from 'bcrypt';

async function seedStaffsAndSkills() {
  console.log('Connecting to database for seeding 6 Staffs & Skills...');
  await AppDataSource.initialize();

  try {
    const userRepo = AppDataSource.getRepository(User);
    const staffRepo = AppDataSource.getRepository(Staff);
    const customerRepo = AppDataSource.getRepository(Customer);
    const hairStyleRepo = AppDataSource.getRepository(HairStyle);
    const skillRepo = AppDataSource.getRepository(StaffSkill);
    const appointmentRepo = AppDataSource.getRepository(Appointment);
    const reviewRepo = AppDataSource.getRepository(Review);

    const defaultPassword = await bcrypt.hash('StaffPassword123!', 10);

    // 1. Ensure required hairstyles exist
    const hairstyleDefs = [
      { name: 'Layer nữ', gender: GenderCategory.FEMALE, desc: 'Tóc tỉa layer tầng phồng tự nhiên', img: 'https://images.unsplash.com/photo-1595476108010-b4d1f102b1b1?w=600' },
      { name: 'Tóc dài gợn sóng', gender: GenderCategory.FEMALE, desc: 'Tóc dài uốn lượn sóng nhẹ nhàng nữ tính', img: 'https://images.unsplash.com/photo-1580618672591-eb180b1a973f?w=600' },
      { name: 'Uốn xoăn sóng', gender: GenderCategory.FEMALE, desc: 'Sóng lọn bồng bềnh sang trọng', img: 'https://images.unsplash.com/photo-1560066984-138dadb4c035?w=600' },
      { name: 'Undercut', gender: GenderCategory.MALE, desc: 'Cắt gọn 2 bên, vuốt ngược hiện đại', img: 'https://images.unsplash.com/photo-1622286342621-4bd786c2447c?w=600' },
      { name: 'Fade nam', gender: GenderCategory.MALE, desc: 'Hiệu ứng mờ dần cạo sát cổ điển', img: 'https://images.unsplash.com/photo-1503951914875-452162b0f3f1?w=600' },
      { name: 'Side part', gender: GenderCategory.MALE, desc: 'Rẽ ngôi 7/3 hoặc 6/4 lịch lãm', img: 'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?w=600' },
      { name: 'Mullet', gender: GenderCategory.UNISEX, desc: 'Đuôi tóc dài cá tính phong cách', img: 'https://images.unsplash.com/photo-1605497788044-5a32c7078486?w=600' },
    ];

    const hairStylesMap = new Map<string, HairStyle>();

    for (const def of hairstyleDefs) {
      let hs = await hairStyleRepo.findOne({ where: { name: def.name } });
      if (!hs) {
        hs = hairStyleRepo.create({
          name: def.name,
          genderCategory: def.gender,
          description: def.desc,
          imageUrl: def.img,
        });
        hs = await hairStyleRepo.save(hs);
      }
      hairStylesMap.set(def.name, hs);
    }

    // 2. Define the 6 Staffs matching UI image
    const staffDefs = [
      {
        fullName: 'Nguyễn Minh Anh',
        email: 'minhanh.stylist@salon.com',
        phone: '0901111001',
        experienceYears: 8,
        ratingAvg: 4.9,
        bio: 'Chuyên cắt layer, uốn sóng và tạo kiểu hiện đại. Từng đạt giải Stylist của năm 2024.',
        avatarUrl: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=400',
        skills: ['Layer nữ', 'Tóc dài gợn sóng', 'Uốn xoăn sóng'],
      },
      {
        fullName: 'Trần Quốc Bảo',
        email: 'quocbao.barber@salon.com',
        phone: '0901111002',
        experienceYears: 6,
        ratingAvg: 4.8,
        bio: 'Barber chuyên nghiệp với kỹ thuật cắt Fade và Undercut chuẩn nét châu Âu.',
        avatarUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400',
        skills: ['Undercut', 'Fade nam'],
      },
      {
        fullName: 'Lê Thu Hà',
        email: 'thuha.color@salon.com',
        phone: '0901111003',
        experienceYears: 7,
        ratingAvg: 4.7,
        bio: 'Chuyên gia nhuộm tóc và uốn xoăn sóng, phối màu thời thượng nâng tông da.',
        avatarUrl: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=400',
        skills: ['Tóc dài gợn sóng', 'Uốn xoăn sóng'],
      },
      {
        fullName: 'Phạm Hoàng Nam',
        email: 'hoangnam.stylist@salon.com',
        phone: '0901111004',
        experienceYears: 4,
        ratingAvg: 4.6,
        bio: 'Tạo mẫu tóc nam trẻ trung dẫn đầu xu hướng Hàn Quốc: Side part, Mullet.',
        avatarUrl: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=400',
        skills: ['Side part', 'Mullet'],
      },
      {
        fullName: 'Vũ Ngọc Lan',
        email: 'ngoclan.perm@salon.com',
        phone: '0901111005',
        experienceYears: 9,
        ratingAvg: 4.9,
        bio: 'Kinh nghiệm 9 năm uốn sóng bồng bềnh, giữ nếp lâu và phục hồi hư tổn.',
        avatarUrl: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?w=400',
        skills: ['Uốn xoăn sóng', 'Tóc dài gợn sóng'],
      },
      {
        fullName: 'Đặng Tuấn Kiệt',
        email: 'tuankiet.barber@salon.com',
        phone: '0901111006',
        experienceYears: 5,
        ratingAvg: 4.5,
        bio: 'Kỹ thuật cạo Fade mượt mà và Undercut góc cạnh đầy nam tính.',
        avatarUrl: 'https://images.unsplash.com/photo-1522075469751-3a6694fb2f61?w=400',
        skills: ['Fade nam', 'Undercut'],
      },
    ];

    const seededStaffs: Staff[] = [];

    for (const sDef of staffDefs) {
      let user = await userRepo.findOne({ where: { email: sDef.email } });
      if (!user) {
        user = userRepo.create({
          fullName: sDef.fullName,
          email: sDef.email,
          phoneNumber: sDef.phone,
          passwordHash: defaultPassword,
          role: UserRole.STAFF,
          avatarUrl: sDef.avatarUrl,
        });
        user = await userRepo.save(user);
      } else {
        user.fullName = sDef.fullName;
        user.avatarUrl = sDef.avatarUrl;
        await userRepo.save(user);
      }

      let staff = await staffRepo.findOne({ where: { userId: user.id } });
      if (!staff) {
        staff = staffRepo.create({
          userId: user.id,
          bio: sDef.bio,
          experienceYears: sDef.experienceYears,
          ratingAvg: sDef.ratingAvg,
          isActive: 1,
        });
        staff = await staffRepo.save(staff);
      } else {
        staff.bio = sDef.bio;
        staff.experienceYears = sDef.experienceYears;
        staff.ratingAvg = sDef.ratingAvg;
        staff.isActive = 1;
        staff = await staffRepo.save(staff);
      }

      seededStaffs.push(staff);

      // Link staff skills
      for (const skillName of sDef.skills) {
        const hs = hairStylesMap.get(skillName);
        if (hs) {
          const existingSkill = await skillRepo.findOne({
            where: { staffId: staff.id, hairStyleId: hs.id },
          });
          if (!existingSkill) {
            await skillRepo.save(
              skillRepo.create({
                staffId: staff.id,
                hairStyleId: hs.id,
                serviceId: null,
              }),
            );
          }
        }
      }
    }

    // 3. Ensure customers exist for sample reviews
    let custUser1 = await userRepo.findOne({ where: { email: 'mai.customer@gmail.com' } });
    if (!custUser1) {
      custUser1 = await userRepo.save(
        userRepo.create({
          fullName: 'Nguyễn Thị Mai',
          email: 'mai.customer@gmail.com',
          phoneNumber: '0912345678',
          passwordHash: defaultPassword,
          role: UserRole.CUSTOMER,
          avatarUrl: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=400',
        }),
      );
    }
    let cust1 = await customerRepo.findOne({ where: { userId: custUser1.id } });
    if (!cust1) {
      cust1 = await customerRepo.save(customerRepo.create({ userId: custUser1.id }));
    }

    let custUser2 = await userRepo.findOne({ where: { email: 'hung.customer@gmail.com' } });
    if (!custUser2) {
      custUser2 = await userRepo.save(
        userRepo.create({
          fullName: 'Trần Văn Hùng',
          email: 'hung.customer@gmail.com',
          phoneNumber: '0987654321',
          passwordHash: defaultPassword,
          role: UserRole.CUSTOMER,
          avatarUrl: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=400',
        }),
      );
    }
    let cust2 = await customerRepo.findOne({ where: { userId: custUser2.id } });
    if (!cust2) {
      cust2 = await customerRepo.save(customerRepo.create({ userId: custUser2.id }));
    }

    // 4. Seed reviews for Nguyễn Minh Anh (Staff 1)
    const staff1 = seededStaffs[0];
    const hsLayer = hairStylesMap.get('Layer nữ');

    // Create 2 completed appointments to satisfy review foreign key
    let app1 = await appointmentRepo.findOne({ where: { staffId: staff1.id, customerId: cust1.id } });
    if (!app1) {
      const newApp1 = appointmentRepo.create({
        customerId: cust1.id,
        staffId: staff1.id,
        hairStyleId: hsLayer ? hsLayer.id : null,
        appointmentDate: '2026-10-15',
        startTime: '09:00:00',
        endTime: '10:00:00',
        status: AppointmentStatus.COMPLETED,
        totalPrice: 250000,
      });
      app1 = await appointmentRepo.save(newApp1);
    }

    let app2 = await appointmentRepo.findOne({ where: { staffId: staff1.id, customerId: cust2.id } });
    if (!app2) {
      const newApp2 = appointmentRepo.create({
        customerId: cust2.id,
        staffId: staff1.id,
        hairStyleId: hsLayer ? hsLayer.id : null,
        appointmentDate: '2026-10-16',
        startTime: '14:00:00',
        endTime: '15:30:00',
        status: AppointmentStatus.COMPLETED,
        totalPrice: 450000,
      });
      app2 = await appointmentRepo.save(newApp2);
    }

    const rev1 = await reviewRepo.findOne({ where: { appointmentId: app1.id } });
    if (!rev1) {
      await reviewRepo.save(
        reviewRepo.create({
          appointmentId: app1.id,
          customerId: cust1.id,
          staffId: staff1.id,
          rating: 5,
          comment: 'Chị làm tóc rất tỉ mỉ, kiểu tóc đúng ý mình. Sẽ quay lại!',
        }),
      );
    }

    const rev2 = await reviewRepo.findOne({ where: { appointmentId: app2.id } });
    if (!rev2) {
      await reviewRepo.save(
        reviewRepo.create({
          appointmentId: app2.id,
          customerId: cust2.id,
          staffId: staff1.id,
          rating: 5,
          comment: 'Chị làm tóc rất tỉ mỉ, kiểu tóc đúng ý mình. Sẽ quay lại!',
        }),
      );
    }

    console.log('Successfully seeded 6 Staffs, Hairstyles, Skills & Reviews matching UI design!');
  } catch (error) {
    console.error('Error in seedStaffsAndSkills:', error);
  } finally {
    await AppDataSource.destroy();
  }
}

seedStaffsAndSkills();
