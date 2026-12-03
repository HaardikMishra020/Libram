import { Body, Controller, Get, Post, Req } from '@nestjs/common';
import { IsEmail, IsString, MinLength } from 'class-validator';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service';
import { ApiError, ApiRequest, Permit, Public } from './common';

class SignInDto {
  @IsEmail() email!: string;
  @IsString() password!: string;
}

@Controller('auth')
export class AuthController {
  constructor(private readonly db: PrismaService) {}

  @Public()
  @Post('sign-in')
  async signIn(@Body() dto: SignInDto, @Req() req: ApiRequest) {
    const user = await this.db.user.findUnique({
      where: { email: dto.email.toLowerCase() },
      include: { member: true },
    });
    if (!user || user.deletedAt || user.member?.deletedAt)
      throw new ApiError('BAD_CREDENTIALS', 'Invalid email or password', 401);
    if (user.lockedUntil && user.lockedUntil > new Date())
      throw new ApiError('ACCOUNT_LOCKED', 'Account temporarily locked', 423);
    if (!(await bcrypt.compare(dto.password, user.passwordHash))) {
      const max = Number(
        (
          await this.db.settingVersion.findFirst({
            where: {
              key: 'login_max_failures',
              effectiveAt: { lte: new Date() },
            },
            orderBy: { effectiveAt: 'desc' },
          })
        )?.value ?? 5,
      );
      const count = user.failedLoginAttempts + 1;
      const minutes = Number(
        (
          await this.db.settingVersion.findFirst({
            where: {
              key: 'login_lockout_minutes',
              effectiveAt: { lte: new Date() },
            },
            orderBy: { effectiveAt: 'desc' },
          })
        )?.value ?? 15,
      );
      await this.db.user.update({
        where: { id: user.id },
        data: {
          failedLoginAttempts: count >= max ? 0 : count,
          lockedUntil:
            count >= max ? new Date(Date.now() + minutes * 60000) : null,
        },
      });
      throw new ApiError('BAD_CREDENTIALS', 'Invalid email or password', 401);
    }
    await this.db.user.update({
      where: { id: user.id },
      data: { failedLoginAttempts: 0, lockedUntil: null },
    });
    await new Promise<void>((resolve, reject) =>
      req.session.regenerate((error) => (error ? reject(error) : resolve())),
    );
    req.session.userId = user.id;
    await new Promise<void>((resolve, reject) =>
      req.session.save((error) => (error ? reject(error) : resolve())),
    );
    return { id: user.id, email: user.email };
  }

  @Permit('books.read')
  @Get('me')
  me(@Req() req: ApiRequest) {
    return req.currentUser;
  }

  @Permit('books.read')
  @Post('logout')
  async logout(@Req() req: ApiRequest) {
    await new Promise<void>((resolve, reject) =>
      req.session.destroy((error) => (error ? reject(error) : resolve())),
    );
    return { signed_out: true };
  }
}
