import AppDataSource from '../data-source';
import { User } from '../../users/entities/user.entity';
import { Customer } from '../../customers/entities/customer.entity';
import { Staff } from '../../staffs/entities/staff.entity';
import { Service } from '../../services/entities/service.entity';
import { HairStyle } from '../../hair-styles/entities/hair-style.entity';
import { UserRole } from '../../common/enums/user-role.enum';
import { GenderCategory } from '../../common/enums/gender-category.enum';
import * as bcrypt from 'bcrypt';

async function runSeed() {
  console.log('Connecting to database for seeding...');
  await AppDataSource.initialize();
  console.log('Database connected successfully.');

  const queryRunner = AppDataSource.createQueryRunner();
  await queryRunner.connect();

  try {
    const defaultPasswordHash = await bcrypt.hash('Password123!', 10);

    const userRepo = AppDataSource.getRepository(User);
    const customerRepo = AppDataSource.getRepository(Customer);
    const staffRepo = AppDataSource.getRepository(Staff);
    const serviceRepo = AppDataSource.getRepository(Service);
    const hairStyleRepo = AppDataSource.getRepository(HairStyle);

    // Check if data already exists
    const userCount = await userRepo.count();
    if (userCount > 0) {
      console.log('Data already seeded. Skipping seed execution.');
      await AppDataSource.destroy();
      return;
    }

    console.log('Seeding Users, Staffs, Customers...');

    // 1. Admin User
    const adminUser = userRepo.create({
      fullName: 'System Admin',
      email: 'admin@salon.com',
      phoneNumber: '0900000001',
      passwordHash: defaultPasswordHash,
      role: UserRole.ADMIN,
      avatarUrl: 'https://example.com/avatars/admin.jpg',
    });
    await userRepo.save(adminUser);

    // 2. Staff 1 User & Staff
    const staff1User = await userRepo.save(
      userRepo.create({
        fullName: 'Nguyen Van A',
        email: 'staff1@salon.com',
        phoneNumber: '0900000002',
        passwordHash: defaultPasswordHash,
        role: UserRole.STAFF,
        avatarUrl: 'https://example.com/avatars/staff1.jpg',
      }),
    );
    await staffRepo.save(
      staffRepo.create({
        userId: staff1User.id,
        bio: 'Stylist chuyên nghiệp 5 năm kinh nghiệm',
        experienceYears: 5,
        ratingAvg: 4.8,
        isActive: 1,
      }),
    );

    // 3. Staff 2 User & Staff
    const staff2User = await userRepo.save(
      userRepo.create({
        fullName: 'Tran Thi B',
        email: 'staff2@salon.com',
        phoneNumber: '0900000003',
        passwordHash: defaultPasswordHash,
        role: UserRole.STAFF,
        avatarUrl: 'https://example.com/avatars/staff2.jpg',
      }),
    );
    await staffRepo.save(
      staffRepo.create({
        userId: staff2User.id,
        bio: 'Chuyên gia uốn nhuộm sáng tạo',
        experienceYears: 3,
        ratingAvg: 4.9,
        isActive: 1,
      }),
    );

    // 4. Customer 1
    const customer1User = await userRepo.save(
      userRepo.create({
        fullName: 'Le Van C',
        email: 'customer1@salon.com',
        phoneNumber: '0900000004',
        passwordHash: defaultPasswordHash,
        role: UserRole.CUSTOMER,
        avatarUrl: 'https://example.com/avatars/customer1.jpg',
      }),
    );
    await customerRepo.save(
      customerRepo.create({
        userId: customer1User.id,
        membershipLevel: 'VIP',
      }),
    );

    // 5. Customer 2
    const customer2User = await userRepo.save(
      userRepo.create({
        fullName: 'Pham Thi D',
        email: 'customer2@salon.com',
        phoneNumber: '0900000005',
        passwordHash: defaultPasswordHash,
        role: UserRole.CUSTOMER,
        avatarUrl: 'https://example.com/avatars/customer2.jpg',
      }),
    );
    await customerRepo.save(
      customerRepo.create({
        userId: customer2User.id,
        membershipLevel: 'NORMAL',
      }),
    );

    // 6. Customer 3
    const customer3User = await userRepo.save(
      userRepo.create({
        fullName: 'Hoang Van E',
        email: 'customer3@salon.com',
        phoneNumber: '0900000006',
        passwordHash: defaultPasswordHash,
        role: UserRole.CUSTOMER,
        avatarUrl: 'https://example.com/avatars/customer3.jpg',
      }),
    );
    await customerRepo.save(
      customerRepo.create({
        userId: customer3User.id,
        membershipLevel: 'NORMAL',
      }),
    );

    console.log('Seeding Services...');
    await serviceRepo.save([
      serviceRepo.create({
        name: 'Cắt tóc nam',
        description: 'Cắt và gội sấy tạo kiểu nam',
        price: 100000.0,
        durationMinutes: 30,
        imageUrl: 'https://example.com/services/cat-nam.jpg',
        isAvailable: 1,
      }),
      serviceRepo.create({
        name: 'Cắt tóc nữ',
        description: 'Cắt tạo kiểu và sấy tạo dáng nữ',
        price: 200000.0,
        durationMinutes: 45,
        imageUrl: 'https://example.com/services/cat-nu.jpg',
        isAvailable: 1,
      }),
      serviceRepo.create({
        name: 'Uốn tóc cao cấp',
        description: 'Uốn xoăn sóng nước thời trang',
        price: 500000.0,
        durationMinutes: 90,
        imageUrl: 'https://example.com/services/uon-toc.jpg',
        isAvailable: 1,
      }),
      serviceRepo.create({
        name: 'Nhuộm tóc thời trang',
        description: 'Nhuộm màu tự nhiên không tẩy',
        price: 600000.0,
        durationMinutes: 90,
        imageUrl: 'https://example.com/services/nhuom-toc.jpg',
        isAvailable: 1,
      }),
      serviceRepo.create({
        name: 'Gội đầu dưỡng sinh',
        description: 'Gội đầu massage thư giãn 60 phút',
        price: 150000.0,
        durationMinutes: 60,
        imageUrl: 'https://example.com/services/goi-dau.jpg',
        isAvailable: 1,
      }),
    ]);

    console.log('Seeding HairStyles...');
    await hairStyleRepo.save([
      hairStyleRepo.create({
        name: 'Undercut Modern',
        genderCategory: GenderCategory.MALE,
        description: 'Kiểu tóc undercut hiện đại, nam tính',
        imageUrl: 'https://example.com/hairstyles/undercut.jpg',
      }),
      hairStyleRepo.create({
        name: 'Layer Nam',
        genderCategory: GenderCategory.MALE,
        description: 'Kiểu tóc layer lãng tử cho nam',
        imageUrl: 'https://example.com/hairstyles/layer-nam.jpg',
      }),
      hairStyleRepo.create({
        name: 'Layer Nữ Xoăn Sóng',
        genderCategory: GenderCategory.FEMALE,
        description: 'Kiểu tóc layer nữ uốn xoăn sóng nhẹ nhàng',
        imageUrl: 'https://example.com/hairstyles/layer-nu.jpg',
      }),
      hairStyleRepo.create({
        name: 'Bob Short',
        genderCategory: GenderCategory.FEMALE,
        description: 'Tóc bob ngắn cá tính',
        imageUrl: 'https://example.com/hairstyles/bob.jpg',
      }),
      hairStyleRepo.create({
        name: 'Mullet Unisex',
        genderCategory: GenderCategory.UNISEX,
        description: 'Kiểu tóc mullet phong cách, thời thượng',
        imageUrl: 'https://example.com/hairstyles/mullet.jpg',
      }),
    ]);

    console.log('Seeding completed successfully!');
  } catch (error) {
    console.error('Error seeding database:', error);
  } finally {
    await AppDataSource.destroy();
  }
}

runSeed();
