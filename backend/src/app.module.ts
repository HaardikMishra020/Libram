import { Controller, Get, Module } from '@nestjs/common';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { PrismaModule } from '../prisma/prisma.module';
import { AccessGuard, ApiFilter, Envelope, Public } from './common';
import { AuthController } from './auth';
import { BooksController } from './books';
import { MembersController } from './members';
import { LoansController } from './loans';
import { SettingsController } from './settings';
import { AuditController } from './audit';

@Controller('health')
class HealthController {
  @Public() @Get() check() {
    return { status: 'ok' };
  }
}

@Module({
  imports: [PrismaModule],
  controllers: [
    HealthController,
    AuthController,
    BooksController,
    MembersController,
    LoansController,
    SettingsController,
    AuditController,
  ],
  providers: [
    { provide: APP_GUARD, useClass: AccessGuard },
    { provide: APP_FILTER, useClass: ApiFilter },
    { provide: APP_INTERCEPTOR, useClass: Envelope },
  ],
})
export class AppModule {}
