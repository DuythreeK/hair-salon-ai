import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { AuthService } from './auth.service';
import { User } from '../users/entities/user.entity';
import { Customer } from '../customers/entities/customer.entity';
import { UserRole } from '../common/enums/user-role.enum';
import { UnauthorizedException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';

describe('AuthService', () => {
  let authService: AuthService;

  const mockUser: User = {
    id: '1',
    fullName: 'Le Van C',
    email: 'customer1@salon.com',
    phoneNumber: '0900000004',
    passwordHash: '',
    role: UserRole.CUSTOMER,
    avatarUrl: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    customer: {
      id: '1',
      userId: '1',
      membershipLevel: 'NORMAL',
    } as any,
    staff: null as any,
  };

  const mockUserRepository = {
    findOne: jest.fn(),
    create: jest.fn(),
    save: jest.fn(),
  };

  const mockCustomerRepository = {
    create: jest.fn(),
    save: jest.fn(),
  };

  const mockDataSource = {
    createQueryRunner: jest.fn(),
  };

  beforeAll(async () => {
    mockUser.passwordHash = await bcrypt.hash('Password123!', 10);
  });

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        {
          provide: getRepositoryToken(User),
          useValue: mockUserRepository,
        },
        {
          provide: getRepositoryToken(Customer),
          useValue: mockCustomerRepository,
        },
        {
          provide: DataSource,
          useValue: mockDataSource,
        },
      ],
    }).compile();

    authService = module.get<AuthService>(AuthService);
  });

  describe('JWT Token Generation & Verification', () => {
    it('should generate a valid JWT token and verify it correctly', () => {
      const token = authService.generateToken(mockUser);
      expect(typeof token).toBe('string');
      expect(token.split('.')).toHaveLength(3);

      const payload = authService.verifyToken(token);
      expect(payload.sub).toBe('1');
      expect(payload.email).toBe('customer1@salon.com');
      expect(payload.role).toBe(UserRole.CUSTOMER);
      expect(payload.exp).toBeGreaterThan(Math.floor(Date.now() / 1000));
    });

    it('should throw UnauthorizedException when token is tampered with', () => {
      const token = authService.generateToken(mockUser);
      const tampered = token.slice(0, -5) + 'abcde';
      expect(() => authService.verifyToken(tampered)).toThrow(
        UnauthorizedException,
      );
    });
  });

  describe('Login', () => {
    it('should successfully login with correct email and password', async () => {
      mockUserRepository.findOne.mockResolvedValue(mockUser);

      const result = await authService.login({
        email: 'customer1@salon.com',
        password: 'Password123!',
      });

      expect(result).toHaveProperty('accessToken');
      expect(result.user.email).toBe('customer1@salon.com');
      expect(result.user.fullName).toBe('Le Van C');
      expect((result.user as any).passwordHash).toBeUndefined();
    });

    it('should throw UnauthorizedException with wrong password', async () => {
      mockUserRepository.findOne.mockResolvedValue(mockUser);

      await expect(
        authService.login({
          email: 'customer1@salon.com',
          password: 'WrongPassword!',
        }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('should throw UnauthorizedException if user not found', async () => {
      mockUserRepository.findOne.mockResolvedValue(null);

      await expect(
        authService.login({
          email: 'notfound@salon.com',
          password: 'Password123!',
        }),
      ).rejects.toThrow(UnauthorizedException);
    });
  });
});
