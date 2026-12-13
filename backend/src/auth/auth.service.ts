import {
  Injectable,
  UnauthorizedException,
  ConflictException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';
import { User } from '../users/entities/user.entity';
import { Customer } from '../customers/entities/customer.entity';
import { UserRole } from '../common/enums/user-role.enum';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { JwtPayload } from './decorators/current-user.decorator';

@Injectable()
export class AuthService {
  private readonly jwtSecret: string;
  private readonly tokenExpiresInSeconds: number;

  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    @InjectRepository(Customer)
    private readonly customerRepository: Repository<Customer>,
    private readonly dataSource: DataSource,
  ) {
    this.jwtSecret = process.env.JWT_SECRET || 'hair-salon-ai-jwt-secret-key-2026';
    this.tokenExpiresInSeconds = 7 * 24 * 3600; // 7 days
  }

  /**
   * Đăng ký tài khoản khách hàng mới kèm tạo bản ghi Customer trong transaction
   */
  async register(dto: RegisterDto) {
    const emailNorm = dto.email.trim().toLowerCase();
    const phoneNorm = dto.phoneNumber.trim();

    // Kiểm tra trùng lặp email
    const existingEmail = await this.userRepository.findOne({
      where: { email: emailNorm },
    });
    if (existingEmail) {
      throw new ConflictException('Email này đã được sử dụng');
    }

    // Kiểm tra trùng lặp số điện thoại
    const existingPhone = await this.userRepository.findOne({
      where: { phoneNumber: phoneNorm },
    });
    if (existingPhone) {
      throw new ConflictException('Số điện thoại này đã được sử dụng');
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);

    // Sử dụng transaction để đảm bảo cả User và Customer được tạo đồng thời
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const newUser = queryRunner.manager.create(User, {
        fullName: dto.fullName.trim(),
        email: emailNorm,
        phoneNumber: phoneNorm,
        passwordHash,
        role: UserRole.CUSTOMER,
        avatarUrl: null,
      });
      const savedUser = await queryRunner.manager.save(User, newUser);

      const newCustomer = queryRunner.manager.create(Customer, {
        userId: savedUser.id,
        membershipLevel: 'NORMAL',
      });
      const savedCustomer = await queryRunner.manager.save(Customer, newCustomer);

      await queryRunner.commitTransaction();

      const token = this.generateToken(savedUser);
      return {
        accessToken: token,
        user: this.sanitizeUser(savedUser, savedCustomer),
      };
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  /**
   * Đăng nhập người dùng bằng email và mật khẩu
   */
  async login(dto: LoginDto) {
    const emailNorm = dto.email.trim().toLowerCase();

    const user = await this.userRepository.findOne({
      where: { email: emailNorm },
      relations: ['customer', 'staff'],
    });

    if (!user) {
      throw new UnauthorizedException('Email hoặc mật khẩu không chính xác');
    }

    const isMatch = await bcrypt.compare(dto.password, user.passwordHash);
    if (!isMatch) {
      throw new UnauthorizedException('Email hoặc mật khẩu không chính xác');
    }

    if (Number(user.isActive ?? 1) === 0) {
      throw new UnauthorizedException(
        'Tài khoản của bạn đã bị khóa. Vui lòng liên hệ quản trị viên.',
      );
    }

    const token = this.generateToken(user);
    return {
      accessToken: token,
      user: this.sanitizeUser(user, user.customer),
    };
  }

  /**
   * Tạo JWT Token chuẩn RFC 7519 bằng HMAC-SHA256
   */
  generateToken(user: User): string {
    const now = Math.floor(Date.now() / 1000);
    const payload: JwtPayload = {
      sub: String(user.id),
      email: user.email,
      role: user.role,
      iat: now,
      exp: now + this.tokenExpiresInSeconds,
    };

    const header = Buffer.from(
      JSON.stringify({ alg: 'HS256', typ: 'JWT' }),
    ).toString('base64url');
    const encodedPayload = Buffer.from(JSON.stringify(payload)).toString(
      'base64url',
    );
    const signature = crypto
      .createHmac('sha256', this.jwtSecret)
      .update(`${header}.${encodedPayload}`)
      .digest('base64url');

    return `${header}.${encodedPayload}.${signature}`;
  }

  /**
   * Xác thực và giải mã JWT Token
   */
  verifyToken(token: string): JwtPayload {
    const parts = token.split('.');
    if (parts.length !== 3) {
      throw new UnauthorizedException('Mã token không đúng định dạng');
    }

    const [header, payload, signature] = parts;
    const expectedSig = crypto
      .createHmac('sha256', this.jwtSecret)
      .update(`${header}.${payload}`)
      .digest('base64url');

    if (signature !== expectedSig) {
      throw new UnauthorizedException('Chữ ký token không hợp lệ');
    }

    try {
      const decoded: JwtPayload = JSON.parse(
        Buffer.from(payload, 'base64url').toString('utf8'),
      );
      const now = Math.floor(Date.now() / 1000);
      if (decoded.exp && decoded.exp < now) {
        throw new UnauthorizedException('Phiên đăng nhập đã hết hạn');
      }
      return decoded;
    } catch (e) {
      throw new UnauthorizedException('Không thể giải mã token');
    }
  }

  /**
   * Loại bỏ passwordHash trước khi trả về client
   */
  sanitizeUser(user: User, customer?: Customer | null) {
    return {
      id: String(user.id),
      fullName: user.fullName,
      email: user.email,
      phoneNumber: user.phoneNumber,
      role: user.role,
      avatarUrl: user.avatarUrl,
      membershipLevel: customer ? customer.membershipLevel : undefined,
      customerId: customer ? String(customer.id) : undefined,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }
}
