import { IsString, IsNotEmpty, IsOptional, MaxLength } from 'class-validator';

export class SendChatMessageDto {
  @IsOptional()
  @IsString()
  customerId?: string;

  @IsOptional()
  @IsString()
  sessionId?: string;

  @IsString()
  @IsNotEmpty({ message: 'Nội dung tin nhắn không được để trống.' })
  @MaxLength(2000, { message: 'Nội dung tin nhắn không vượt quá 2000 ký tự.' })
  content: string;
}
