import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import {
  IsEmail,
  IsOptional,
  IsString,
  MinLength,
  Matches,
} from 'class-validator';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service';
import { ApiError, ApiRequest, paging, Permit } from './common';

class CreateMemberDto {
  @IsEmail() email!: string;
  @IsString() @MinLength(12) password!: string;
  @IsString() @MinLength(1) full_name!: string;
}
class UpdateMemberDto {
  @IsOptional() @IsString() @MinLength(1) full_name?: string;
}
class ListMembersDto {
  @IsOptional() @Matches(/^\d+$/) page?: string;
  @IsOptional() @Matches(/^\d+$/) limit?: string;
}

@Controller('members')
export class MembersController {
  constructor(private readonly db: PrismaService) {}
  @Permit('members.create')
  @Post()
  async create(@Body() body: CreateMemberDto, @Req() req: ApiRequest) {
    const email = body.email.toLowerCase();
    if (await this.db.user.findUnique({ where: { email } }))
      throw new ApiError('EMAIL_EXISTS', 'Email already registered', 409);
    const role = await this.db.role.findUnique({ where: { name: 'MEMBER' } });
    if (!role)
      throw new ApiError('ROLE_MISSING', 'Member role is missing', 500);
    const passwordHash = await bcrypt.hash(body.password, 12);
    return this.db.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: { email, passwordHash, roleId: role.id },
      });
      const member = await tx.member.create({
        data: { userId: user.id, fullName: body.full_name },
      });
      await tx.auditLog.create({
        data: {
          actorId: req.currentUser.id,
          action: 'members.create',
          resourceType: 'member',
          resourceId: member.id,
        },
      });
      return { id: member.id, full_name: member.fullName, email };
    });
  }
  @Permit('members.read')
  @Get()
  async list(@Query() query: ListMembersDto, @Req() req: ApiRequest) {
    if (req.currentUser.scope === 'OWN')
      throw new ApiError('FORBIDDEN', 'Permission denied', 403);
    const pg = paging(query.page, query.limit);
    const where = { deletedAt: null, user: { deletedAt: null } };
    const [items, total] = await this.db.$transaction([
      this.db.member.findMany({
        where,
        skip: pg.skip,
        take: pg.take,
        orderBy: { createdAt: 'desc' },
        select: { id: true, fullName: true, user: { select: { email: true } } },
      }),
      this.db.member.count({ where }),
    ]);
    return {
      items,
      pagination: {
        page: pg.page,
        limit: pg.limit,
        total,
        total_pages: Math.ceil(total / pg.limit),
      },
    };
  }
  @Permit('members.read')
  @Get(':id')
  async get(@Param('id', ParseUUIDPipe) id: string, @Req() req: ApiRequest) {
    const member = await this.db.member.findFirst({
      where: {
        id,
        deletedAt: null,
        user: { deletedAt: null },
        ...(req.currentUser.scope === 'OWN' && { userId: req.currentUser.id }),
      },
      select: { id: true, fullName: true, user: { select: { email: true } } },
    });
    if (!member)
      throw new ApiError('MEMBER_NOT_FOUND', 'Member not found', 404);
    return member;
  }
  @Permit('members.edit')
  @Patch(':id')
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: UpdateMemberDto,
    @Req() req: ApiRequest,
  ) {
    await this.get(id, req);
    return this.db.$transaction(async (tx) => {
      const member = await tx.member.update({
        where: { id },
        data: { fullName: body.full_name },
      });
      await tx.auditLog.create({
        data: {
          actorId: req.currentUser.id,
          action: 'members.update',
          resourceType: 'member',
          resourceId: id,
        },
      });
      return { id: member.id, full_name: member.fullName };
    });
  }
  @Permit('members.delete')
  @Delete(':id')
  async remove(@Param('id', ParseUUIDPipe) id: string, @Req() req: ApiRequest) {
    await this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${`member:${id}`}))::text`;
      const existing = await tx.member.findFirst({
        where: { id, deletedAt: null },
      });
      if (!existing)
        throw new ApiError('MEMBER_NOT_FOUND', 'Member not found', 404);
      if (
        await tx.loan.count({
          where: { memberId: id, status: 'BORROWED', deletedAt: null },
        })
      )
        throw new ApiError('ACTIVE_LOANS', 'Member has active loans', 409);
      const member = await tx.member.update({
        where: { id },
        data: { deletedAt: new Date() },
      });
      await tx.user.update({
        where: { id: member.userId },
        data: { deletedAt: new Date() },
      });
      await tx.auditLog.create({
        data: {
          actorId: req.currentUser.id,
          action: 'members.delete',
          resourceType: 'member',
          resourceId: id,
        },
      });
    });
    return { id, deleted: true };
  }
}
