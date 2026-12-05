import { Body, Controller, Get, Param, Post, Req } from '@nestjs/common';
import { IsISO8601, IsString } from 'class-validator';
import { PrismaService } from '../prisma/prisma.service';
import { ApiError, ApiRequest, Permit } from './common';

const keys = new Set([
  'loan_duration_days',
  'max_active_loans',
  'fine_per_day',
  'fine_currency',
  'login_max_failures',
  'login_lockout_minutes',
  'session_duration_minutes',
  'isbn_timeout_ms',
  'isbn_retry_count',
  'isbn_retry_delay_ms',
  'cover_max_size_bytes',
]);
export async function setting(db: PrismaService, key: string): Promise<string> {
  const row = await db.settingVersion.findFirst({
    where: { key, effectiveAt: { lte: new Date() } },
    orderBy: { effectiveAt: 'desc' },
  });
  if (!row)
    throw new ApiError('SETTING_MISSING', `Setting ${key} is missing`, 500);
  return row.value;
}

class VersionDto {
  @IsString() value!: string;
  @IsISO8601() effective_at!: string;
}

@Controller('settings')
export class SettingsController {
  constructor(private readonly db: PrismaService) {}
  @Permit('settings.read')
  @Get()
  async list() {
    const rows = await this.db.settingVersion.findMany({
      where: { effectiveAt: { lte: new Date() } },
      orderBy: [{ key: 'asc' }, { effectiveAt: 'desc' }],
      take: 100,
    });
    const current = new Map<string, (typeof rows)[number]>();
    for (const row of rows) {
      if (!current.has(row.key)) current.set(row.key, row);
    }
    return [...current.values()];
  }
  @Permit('settings.read')
  @Get(':key')
  async get(@Param('key') key: string) {
    return { key, value: await setting(this.db, key) };
  }
  @Permit('settings.read')
  @Get(':key/versions')
  async versions(@Param('key') key: string) {
    return this.db.settingVersion.findMany({
      where: { key },
      orderBy: { version: 'desc' },
      take: 100,
    });
  }
  @Permit('settings.edit')
  @Post(':key/versions')
  async add(
    @Param('key') key: string,
    @Body() body: VersionDto,
    @Req() req: ApiRequest,
  ) {
    if (!keys.has(key))
      throw new ApiError('INVALID_SETTING', 'Unknown setting');
    if (
      key === 'fine_currency'
        ? !/^[A-Z]{3}$/.test(body.value)
        : key === 'fine_per_day'
          ? !/^\d{1,8}(\.\d{1,2})?$/.test(body.value)
          : !/^\d{1,9}$/.test(body.value)
    )
      throw new ApiError('INVALID_SETTING', 'Invalid setting value');
    if (
      key !== 'fine_currency' &&
      key !== 'fine_per_day' &&
      Number(body.value) < 1 &&
      key !== 'isbn_retry_count' &&
      key !== 'isbn_retry_delay_ms'
    )
      throw new ApiError('INVALID_SETTING', 'Setting must be positive');
    const latest = await this.db.settingVersion.findFirst({
      where: { key },
      orderBy: { version: 'desc' },
    });
    const row = await this.db.settingVersion.create({
      data: {
        key,
        value: body.value,
        effectiveAt: new Date(body.effective_at),
        version: (latest?.version ?? 0) + 1,
      },
    });
    await this.db.auditLog.create({
      data: {
        actorId: req.currentUser.id,
        action: 'settings.version',
        resourceType: 'setting',
        resourceId: row.id,
      },
    });
    return row;
  }
}
