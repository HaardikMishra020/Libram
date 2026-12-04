import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  Res,
} from '@nestjs/common';
import { IsIn, IsUUID, IsOptional, Matches } from 'class-validator';
import { LoanStatus, Prisma } from '@prisma/client';
import ExcelJS from 'exceljs';
import { Response } from 'express';
import { PrismaService } from '../prisma/prisma.service';
import { ApiError, ApiRequest, paging, Permit } from './common';
import { setting } from './settings';

class BorrowDto {
  @IsUUID() member_id!: string;
  @IsUUID() book_id!: string;
}
class StatusDto {
  @IsIn(['RETURNED', 'LOST']) status!: 'RETURNED' | 'LOST';
}
class ListLoansDto {
  @IsOptional() @Matches(/^\d+$/) page?: string;
  @IsOptional() @Matches(/^\d+$/) limit?: string;
  @IsOptional() @IsIn(['BORROWED', 'RETURNED', 'LOST']) status?: LoanStatus;
}

export function closingFine(
  dueAt: Date,
  rate: Prisma.Decimal,
  now: Date,
): Prisma.Decimal {
  const overdue = Math.max(
    0,
    Math.ceil((now.getTime() - dueAt.getTime()) / 86400000),
  );
  return rate.mul(overdue).toDecimalPlaces(2);
}

export function checkTransition(current: LoanStatus): void {
  if (current !== 'BORROWED')
    throw new ApiError('INVALID_TRANSITION', 'Loan is already closed', 409);
}

@Controller('loans')
export class LoansController {
  constructor(private readonly db: PrismaService) {}

  @Permit('loans.manage')
  @Post()
  async borrow(@Body() body: BorrowDto, @Req() req: ApiRequest) {
    return this.db.$transaction(
      async (tx) => {
        // Lock in a fixed order. A member cannot exceed the limit, and two
        // borrowers cannot select the same available copy concurrently.
        await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${`member:${body.member_id}`}))::text`;
        await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${`book:${body.book_id}`}))::text`;
        const member = await tx.member.findFirst({
          where: {
            id: body.member_id,
            deletedAt: null,
            user: { deletedAt: null },
          },
        });
        const book = await tx.book.findFirst({
          where: { id: body.book_id, deletedAt: null },
        });
        if (!member || !book)
          throw new ApiError('NOT_FOUND', 'Book or member not found', 404);
        const limit = Number(await setting(this.db, 'max_active_loans'));
        const count = await tx.loan.count({
          where: { memberId: member.id, status: 'BORROWED', deletedAt: null },
        });
        if (count >= limit)
          throw new ApiError(
            'LOAN_LIMIT',
            'Member borrowing limit reached',
            409,
          );
        const copy = await tx.bookCopy.findFirst({
          where: { bookId: book.id, status: 'AVAILABLE', deletedAt: null },
          orderBy: { createdAt: 'asc' },
        });
        if (!copy) throw new ApiError('NO_COPY', 'No available copy', 409);
        const reserved = await tx.bookCopy.updateMany({
          where: { id: copy.id, status: 'AVAILABLE' },
          data: { status: 'BORROWED' },
        });
        if (reserved.count !== 1)
          throw new ApiError('NO_COPY', 'No available copy', 409);
        const days = Number(await setting(this.db, 'loan_duration_days'));
        const now = new Date();
        const loan = await tx.loan.create({
          data: {
            memberId: member.id,
            copyId: copy.id,
            dueAt: new Date(now.getTime() + days * 86400000),
            borrowedAt: now,
            finePerDay: new Prisma.Decimal(
              await setting(this.db, 'fine_per_day'),
            ),
            fineCurrency: await setting(this.db, 'fine_currency'),
          },
        });
        await tx.loanEvent.create({
          data: {
            loanId: loan.id,
            previousStatus: null,
            newStatus: 'BORROWED',
            actorId: req.currentUser.id,
          },
        });
        await tx.auditLog.create({
          data: {
            actorId: req.currentUser.id,
            action: 'loans.borrow',
            resourceType: 'loan',
            resourceId: loan.id,
          },
        });
        return loan;
      },
      { timeout: 10000 },
    );
  }

  @Permit('loans.read')
  @Get()
  async list(@Query() query: ListLoansDto, @Req() req: ApiRequest) {
    const pg = paging(query.page, query.limit);
    const where: Prisma.LoanWhereInput = {
      deletedAt: null,
      ...(query.status && { status: query.status }),
      ...(req.currentUser.scope === 'OWN' && {
        memberId:
          req.currentUser.memberId ?? '00000000-0000-0000-0000-000000000000',
      }),
    };
    const [items, total] = await this.db.$transaction([
      this.db.loan.findMany({
        where,
        skip: pg.skip,
        take: pg.take,
        orderBy: { borrowedAt: 'desc' },
        include: {
          member: { select: { id: true, fullName: true } },
          copy: {
            select: {
              barcode: true,
              book: { select: { id: true, title: true } },
            },
          },
        },
      }),
      this.db.loan.count({ where }),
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

  @Permit('loans.export')
  @Get('export')
  async export(@Res() response: Response) {
    const rows = await this.db.loan.findMany({
      where: { deletedAt: null },
      take: 100,
      orderBy: { borrowedAt: 'desc' },
      include: { member: true, copy: { include: { book: true } } },
    });
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Loans');
    sheet.addRow([
      'Loan ID',
      'Member',
      'Book',
      'Status',
      'Borrowed',
      'Due',
      'Fine',
    ]);
    for (const loan of rows)
      sheet.addRow([
        loan.id,
        loan.member.fullName,
        loan.copy.book.title,
        loan.status,
        loan.borrowedAt,
        loan.dueAt,
        Number(loan.fineAmount),
      ]);
    const totalRow = rows.length + 2;
    sheet.getCell(`F${totalRow}`).value = 'Total fines';
    sheet.getCell(`G${totalRow}`).value = {
      formula: rows.length ? `SUM(G2:G${totalRow - 1})` : 'SUM(G1:G1)',
    };
    sheet.getColumn('G').numFmt = '#,##0.00';
    const buffer = await workbook.xlsx.writeBuffer();
    response.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    response.setHeader(
      'Content-Disposition',
      'attachment; filename="loans.xlsx"',
    );
    response.send(Buffer.from(buffer));
  }

  @Permit('loans.read')
  @Get(':id')
  async get(@Param('id', ParseUUIDPipe) id: string, @Req() req: ApiRequest) {
    const loan = await this.db.loan.findFirst({
      where: {
        id,
        deletedAt: null,
        ...(req.currentUser.scope === 'OWN' && {
          memberId:
            req.currentUser.memberId ?? '00000000-0000-0000-0000-000000000000',
        }),
      },
      include: {
        copy: { include: { book: true } },
        events: { orderBy: { createdAt: 'asc' } },
      },
    });
    if (!loan) throw new ApiError('LOAN_NOT_FOUND', 'Loan not found', 404);
    return loan;
  }

  @Permit('loans.manage')
  @Patch(':id/status')
  async close(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: StatusDto,
    @Req() req: ApiRequest,
  ) {
    return this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${`loan:${id}`}))::text`;
      const loan = await tx.loan.findFirst({ where: { id, deletedAt: null } });
      if (!loan) throw new ApiError('LOAN_NOT_FOUND', 'Loan not found', 404);
      checkTransition(loan.status);
      const now = new Date();
      const fine = closingFine(loan.dueAt, loan.finePerDay, now);
      const updated = await tx.loan.update({
        where: { id },
        data: {
          status: body.status,
          returnedAt: body.status === 'RETURNED' ? now : null,
          fineAmount: fine,
        },
      });
      await tx.bookCopy.update({
        where: { id: loan.copyId },
        data: { status: body.status === 'RETURNED' ? 'AVAILABLE' : 'LOST' },
      });
      await tx.loanEvent.create({
        data: {
          loanId: id,
          previousStatus: 'BORROWED',
          newStatus: body.status,
          actorId: req.currentUser.id,
        },
      });
      await tx.auditLog.create({
        data: {
          actorId: req.currentUser.id,
          action: `loans.${body.status.toLowerCase()}`,
          resourceType: 'loan',
          resourceId: id,
        },
      });
      return updated;
    });
  }
}
