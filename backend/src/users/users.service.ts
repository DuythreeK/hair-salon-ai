import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { User } from './entities/user.entity';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import { CloudinaryService } from '../cloudinary/cloudinary.service';
import { UserRole } from '../common/enums/user-role.enum';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    private readonly cloudinaryService: CloudinaryService,
  ) {}

  /**
   * Lấy thông tin cá nhân của người dùng hiện tại
   */
  async getProfile(userId: string) {
    const user = await this.userRepository.findOne({
      where: { id: userId },
      relations: ['customer', 'staff'],
    });

    if (!user) {
      throw new NotFoundException('Không tìm thấy người dùng');
    }

    return this.sanitizeUser(user);
  }

  /**
   * Cập nhật thông tin cá nhân (fullName, phoneNumber, avatarUrl)
   */
  async updateProfile(userId: string, dto: UpdateProfileDto) {
    const user = await this.userRepository.findOne({
      where: { id: userId },
      relations: ['customer'],
    });

    if (!user) {
      throw new NotFoundException('Không tìm thấy người dùng');
    }

    // Nếu đổi số điện thoại, kiểm tra trùng lặp
    if (dto.phoneNumber && dto.phoneNumber.trim() !== user.phoneNumber) {
      const phoneExists = await this.userRepository.findOne({
        where: { phoneNumber: dto.phoneNumber.trim() },
      });
      if (phoneExists && String(phoneExists.id) !== String(userId)) {
        throw new ConflictException('Số điện thoại này đã được sử dụng bởi tài khoản khác');
      }
      user.phoneNumber = dto.phoneNumber.trim();
    }

    if (dto.fullName) {
      user.fullName = dto.fullName.trim();
    }

    if (dto.avatarUrl !== undefined) {
      user.avatarUrl = dto.avatarUrl;
    }

    const saved = await this.userRepository.save(user);
    return this.sanitizeUser(saved);
  }

  /**
   * Upload ảnh đại diện lên Cloudinary (salon-app/avatars/staffs hoặc salon-app/avatars/users)
   * và lưu secure_url vào cột users.avatarUrl
   */
  async uploadAvatar(userId: string, fileBuffer: Buffer) {
    if (!fileBuffer || fileBuffer.length === 0) {
      throw new BadRequestException('File ảnh đại diện không hợp lệ');
    }

    const user = await this.userRepository.findOne({
      where: { id: userId },
      relations: ['customer', 'staff'],
    });

    if (!user) {
      throw new NotFoundException('Không tìm thấy người dùng');
    }

    if (!this.cloudinaryService.isConfigured()) {
      throw new BadRequestException('Cloudinary chưa được cấu hình trên máy chủ');
    }

    const isStaff = user.role === UserRole.STAFF || Boolean(user.staff);
    const folder = isStaff
      ? 'salon-app/avatars/staffs'
      : 'salon-app/avatars/users';
    const publicId = isStaff
      ? `staff-${user.staff?.id || user.id}`
      : `user-${user.id}`;

    const uploaded = await this.cloudinaryService.uploadBuffer(fileBuffer, {
      folder,
      publicId,
      overwrite: true,
    });

    user.avatarUrl = uploaded.secureUrl;
    const saved = await this.userRepository.save(user);

    return {
      avatarUrl: uploaded.secureUrl,
      user: this.sanitizeUser(saved),
    };
  }

  /**
   * Đổi mật khẩu tài khoản
   */
  async changePassword(userId: string, dto: ChangePasswordDto) {
    const user = await this.userRepository.findOne({
      where: { id: userId },
    });

    if (!user) {
      throw new NotFoundException('Không tìm thấy người dùng');
    }

    const isMatch = await bcrypt.compare(dto.currentPassword, user.passwordHash);
    if (!isMatch) {
      throw new BadRequestException('Mật khẩu hiện tại không chính xác');
    }

    if (dto.currentPassword === dto.newPassword) {
      throw new BadRequestException('Mật khẩu mới không được trùng với mật khẩu cũ');
    }

    user.passwordHash = await bcrypt.hash(dto.newPassword, 10);
    await this.userRepository.save(user);

    return {
      success: true,
      message: 'Đổi mật khẩu thành công',
    };
  }

  /**
   * Helper loại bỏ passwordHash khỏi kết quả trả về
   */
  private sanitizeUser(user: User) {
    return {
      id: String(user.id),
      fullName: user.fullName,
      email: user.email,
      phoneNumber: user.phoneNumber,
      role: user.role,
      avatarUrl: user.avatarUrl,
      membershipLevel: user.customer ? user.customer.membershipLevel : undefined,
      customerId: user.customer ? String(user.customer.id) : undefined,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }
}
