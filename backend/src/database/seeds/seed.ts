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
        name: 'Cắt tóc nữ',
        category: 'cut',
        description: 'Cắt tỉa tạo form tóc nữ chuẩn phong cách thời thượng',
        price: 150000.0,
        durationMinutes: 45,
        imageUrl: 'https://example.com/services/cat-nu.jpg',
        isAvailable: 1,
      }),
      serviceRepo.create({
        name: 'Cắt tóc nam',
        category: 'cut',
        description: 'Cắt tóc nam phong cách hiện đại kèm cạo viền tỉ mỉ',
        price: 100000.0,
        durationMinutes: 30,
        imageUrl: 'https://example.com/services/cat-nam.jpg',
        isAvailable: 1,
      }),
      serviceRepo.create({
        name: 'Uốn tóc',
        category: 'curl-straighten',
        description: 'Uốn xoăn sóng nước lơi lãng mạn, dưỡng ẩm collagen',
        price: 800000.0,
        durationMinutes: 120,
        imageUrl: 'https://example.com/services/uon-toc.jpg',
        isAvailable: 1,
      }),
      serviceRepo.create({
        name: 'Nhuộm tóc',
        category: 'dye',
        description: 'Nhuộm màu thời trang chuẩn tone bền màu nhập khẩu',
        price: 900000.0,
        durationMinutes: 150,
        imageUrl: 'https://example.com/services/nhuom-toc.jpg',
        isAvailable: 1,
      }),
      serviceRepo.create({
        name: 'Phục hồi tóc',
        category: 'treatment',
        description: 'Hấp phục hồi chuyên sâu cấu trúc tủy tóc Nano Keratin',
        price: 500000.0,
        durationMinutes: 60,
        imageUrl: 'https://example.com/services/phuc-hoi.jpg',
        isAvailable: 1,
      }),
      serviceRepo.create({
        name: 'Gội đầu dưỡng sinh',
        category: 'shampoo',
        description: 'Gội đầu thảo dược massage cổ vai gáy đã thông kinh lạc',
        price: 120000.0,
        durationMinutes: 40,
        imageUrl: 'https://example.com/services/goi-dau.jpg',
        isAvailable: 1,
      }),
      serviceRepo.create({
        name: 'Duỗi tóc',
        category: 'curl-straighten',
        description: 'Duỗi tóc bóng mượt tự nhiên công nghệ phủ bóng lụa',
        price: 1200000.0,
        durationMinutes: 180,
        imageUrl: 'https://example.com/services/duoi-toc.jpg',
        isAvailable: 1,
      }),
      serviceRepo.create({
        name: 'Tạo kiểu dự tiệc',
        category: 'styling',
        description: 'Tạo kiểu tóc dạ hội, tiệc cưới sang trọng quyến rũ',
        price: 250000.0,
        durationMinutes: 50,
        imageUrl: 'https://example.com/services/tao-kieu.jpg',
        isAvailable: 1,
      }),
      serviceRepo.create({
        name: 'Cắt tóc Layer nữ',
        category: 'cut',
        description: 'Tỉa tầng layer bay bổng ôm trọn khuôn mặt',
        price: 180000.0,
        durationMinutes: 50,
        imageUrl: 'https://example.com/services/layer-nu.jpg',
        isAvailable: 1,
      }),
      serviceRepo.create({
        name: 'Cắt tóc Fade nam',
        category: 'cut',
        description: 'Kỹ thuật skin fade sắc nét phong cách barbershop',
        price: 120000.0,
        durationMinutes: 35,
        imageUrl: 'https://example.com/services/fade-nam.jpg',
        isAvailable: 1,
      }),
      serviceRepo.create({
        name: 'Uốn phồng chân tóc',
        category: 'curl-straighten',
        description: 'Uốn lạnh tạo độ bồng bềnh tự nhiên không lộ vân',
        price: 350000.0,
        durationMinutes: 60,
        imageUrl: 'https://example.com/services/uon-phong.jpg',
        isAvailable: 1,
      }),
      serviceRepo.create({
        name: 'Nhuộm Balayage Ombre',
        category: 'dye',
        description: 'Kỹ thuật nhuộm quét màu nghệ thuật đa tầng',
        price: 1600000.0,
        durationMinutes: 180,
        imageUrl: 'https://example.com/services/balayage.jpg',
        isAvailable: 1,
      }),
      serviceRepo.create({
        name: 'Cấy tế bào mầm tóc',
        category: 'treatment',
        description: 'Liệu trình giảm rụng tóc kích thích mọc tóc công nghệ sinh học',
        price: 850000.0,
        durationMinutes: 90,
        imageUrl: 'https://example.com/services/cay-mam.jpg',
        isAvailable: 1,
      }),
      serviceRepo.create({
        name: 'Gội thảo dược dưỡng sinh VIP',
        category: 'shampoo',
        description: 'Bao gồm đắp mặt nạ ngọc trai và xông đầu thảo mộc',
        price: 220000.0,
        durationMinutes: 70,
        imageUrl: 'https://example.com/services/goi-vip.jpg',
        isAvailable: 1,
      }),
      serviceRepo.create({
        name: 'Duỗi cúp tự nhiên',
        category: 'curl-straighten',
        description: 'Duỗi thẳng đuôi cúp nhẹ nhàng tự nhiên cho tóc lửng',
        price: 950000.0,
        durationMinutes: 150,
        imageUrl: 'https://example.com/services/duoi-cup.jpg',
        isAvailable: 1,
      }),
      serviceRepo.create({
        name: 'Tạo kiểu cô dâu cao cấp',
        category: 'styling',
        description: 'Bới tóc cài voan hoa lộng lẫy ngày trọng đại',
        price: 600000.0,
        durationMinutes: 90,
        imageUrl: 'https://example.com/services/co-dau.jpg',
        isAvailable: 1,
      }),
    ]);

    console.log('Seeding HairStyles...');
    await hairStyleRepo.save([
      hairStyleRepo.create({
        name: 'Undercut Modern',
        genderCategory: GenderCategory.MALE,
        description: 'Kiểu tóc undercut hiện đại, nam tính',
        imageUrl:
          'https://res.cloudinary.com/xijhhn1a/image/upload/v1796096919/salon-app/hairstyles/undercut.png',
      }),
      hairStyleRepo.create({
        name: 'Layer Nam',
        genderCategory: GenderCategory.MALE,
        description: 'Kiểu tóc layer lãng tử cho nam',
        imageUrl:
          'https://res.cloudinary.com/xijhhn1a/image/upload/v1796096920/salon-app/hairstyles/layer_nam.png',
      }),
      hairStyleRepo.create({
        name: 'Layer Nữ Xoăn Sóng',
        genderCategory: GenderCategory.FEMALE,
        description: 'Kiểu tóc layer nữ uốn xoăn sóng nhẹ nhàng',
        imageUrl:
          'https://res.cloudinary.com/xijhhn1a/image/upload/v1796096921/salon-app/hairstyles/uon_xoan_song.jpg',
      }),
      hairStyleRepo.create({
        name: 'Bob Short',
        genderCategory: GenderCategory.FEMALE,
        description: 'Tóc bob ngắn cá tính',
        imageUrl:
          'https://res.cloudinary.com/xijhhn1a/image/upload/v1796096921/salon-app/hairstyles/bob_ngan.jpg',
      }),
      hairStyleRepo.create({
        name: 'Mullet Unisex',
        genderCategory: GenderCategory.UNISEX,
        description: 'Kiểu tóc mullet phong cách, thời thượng',
        imageUrl:
          'https://res.cloudinary.com/xijhhn1a/image/upload/v1796096922/salon-app/hairstyles/mullet_unisex.webp',
      }),
      hairStyleRepo.create({
        name: 'Tóc Búi Cao',
        genderCategory: GenderCategory.FEMALE,
        description: 'Kiểu tóc búi cao thanh lịch phong cách Hàn Quốc, gọn gàng và tôn đường nét cổ',
        imageUrl:
          'https://res.cloudinary.com/xijhhn1a/image/upload/v1796096923/salon-app/hairstyles/bui_cao.png',
      }),
      hairStyleRepo.create({
        name: 'Tóc Fade Nam',
        genderCategory: GenderCategory.MALE,
        description: 'Kiểu tóc skin fade nam sắc nét, phần mái vuốt dựng bồng bềnh phong cách barbershop',
        imageUrl:
          'https://res.cloudinary.com/xijhhn1a/image/upload/v1796096924/salon-app/hairstyles/fade_nam.jpg',
      }),
      hairStyleRepo.create({
        name: 'Layer Nữ Dài Gợn Sóng',
        genderCategory: GenderCategory.FEMALE,
        description: 'Kiểu tóc layer nữ dài qua ngực gợn sóng nhẹ tự nhiên kèm mái bay thanh thoát',
        imageUrl:
          'https://res.cloudinary.com/xijhhn1a/image/upload/v1796096925/salon-app/hairstyles/toc_dai_gon_song.png',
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
