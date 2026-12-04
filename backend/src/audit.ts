import { Controller, Get, Query } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { paging, Permit } from './common';

@Controller('audit-logs')
export class AuditController {
  constructor(private readonly db: PrismaService) {}
  @Permit('settings.edit')
  @Get()
  async list(@Query('page') page?: string, @Query('limit') limit?: string) {
    const pg = paging(page, limit);
    return this.db.auditLog.findMany({
      skip: pg.skip,
      take: pg.take,
      orderBy: { createdAt: 'desc' },
      include: { actor: { select: { email: true } } },
    });
  }
}
