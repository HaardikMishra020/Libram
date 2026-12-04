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
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';
import { randomUUID } from 'node:crypto';
import { Prisma } from '@prisma/client';
import {
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { Response } from 'express';
import { PrismaService } from '../prisma/prisma.service';
import { ApiError, ApiRequest, paging, Permit } from './common';
import { setting } from './settings';

class CreateBookDto {
  @IsOptional() @IsString() isbn?: string;
  @IsOptional() @IsString() title?: string;
  @IsOptional() @IsArray() @IsString({ each: true }) authors?: string[];
  @IsString() category!: string;
  @Type(() => Number) @IsInt() @Min(1) total_copies!: number;
}
class UpdateBookDto {
  @IsOptional() @IsString() title?: string;
  @IsOptional() @IsArray() @IsString({ each: true }) authors?: string[];
  @IsOptional() @IsString() category?: string;
}
class AddCopiesDto {
  @Type(() => Number) @IsInt() @Min(1) count!: number;
}
class ListBooksDto {
  @IsOptional() @Matches(/^\d+$/) page?: string;
  @IsOptional() @Matches(/^\d+$/) limit?: string;
  @IsOptional() @IsString() author?: string;
  @IsOptional() @IsString() category?: string;
  @IsOptional() @IsString() search?: string;
  @IsOptional() @IsIn(['title', 'created_at']) sort_by?: 'title' | 'created_at';
  @IsOptional() @IsIn(['asc', 'desc']) order?: 'asc' | 'desc';
}

async function lookup(isbn: string) {
  if (!/^(?:\d{13}|\d{9}[\dX])$/i.test(isbn))
    throw new ApiError('INVALID_ISBN', 'ISBN must contain 10 or 13 characters');
  const url = `https://openlibrary.org/search.json?isbn=${encodeURIComponent(isbn)}&fields=title,author_name,isbn&limit=10`;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(5000) });
      if (!response.ok)
        throw new Error(`Open Library returned ${response.status}`);
      const data = (await response.json()) as {
        docs?: { title?: string; author_name?: string[]; isbn?: string[] }[];
      };
      const book = data.docs?.find(
        (item) =>
          item.title && item.author_name?.length && item.isbn?.includes(isbn),
      );
      if (!book?.title)
        throw new ApiError('ISBN_NOT_FOUND', 'ISBN not found', 404);
      return { isbn, title: book.title, authors: book.author_name ?? [] };
    } catch (error) {
      if (error instanceof ApiError) throw error;
      if (attempt === 2)
        throw new ApiError(
          'ISBN_LOOKUP_FAILED',
          'Open Library unavailable',
          502,
        );
      await new Promise((resolve) => setTimeout(resolve, 300 * (attempt + 1)));
    }
  }
  throw new ApiError('ISBN_LOOKUP_FAILED', 'Open Library unavailable', 502);
}

function imageType(buffer: Buffer): string | null {
  if (buffer.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff])))
    return 'image/jpeg';
  if (
    buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
  )
    return 'image/png';
  if (
    buffer.subarray(0, 4).toString() === 'RIFF' &&
    buffer.subarray(8, 12).toString() === 'WEBP'
  )
    return 'image/webp';
  return null;
}

@Controller('books')
export class BooksController {
  private readonly s3 = new S3Client({
    region: process.env.AWS_REGION || 'us-east-1',
  });
  constructor(private readonly db: PrismaService) {}

  @Permit('books.read')
  @Get()
  async list(@Query() query: ListBooksDto) {
    const pg = paging(query.page, query.limit);
    const where: Prisma.BookWhereInput = {
      deletedAt: null,
      ...(query.category && { category: query.category }),
      ...(query.author && { authors: { has: query.author } }),
      ...(query.search && {
        title: { contains: query.search, mode: 'insensitive' },
      }),
    };
    const [items, total] = await this.db.$transaction([
      this.db.book.findMany({
        where,
        skip: pg.skip,
        take: pg.take,
        orderBy: [
          {
            [query.sort_by === 'title' ? 'title' : 'createdAt']:
              query.order ?? 'desc',
          },
          { id: 'asc' },
        ],
        include: { _count: { select: { copies: true } } },
      }),
      this.db.book.count({ where }),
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

  @Permit('books.read')
  @Get('lookup/:isbn')
  async isbn(@Param('isbn') isbn: string) {
    const existing = await this.db.book.findFirst({
      where: { isbn, deletedAt: null },
      select: { id: true, title: true, authors: true },
    });
    if (existing)
      return {
        isbn,
        title: existing.title,
        authors: existing.authors,
        existingBookId: existing.id,
      };
    return lookup(isbn);
  }

  @Permit('books.read')
  @Get(':id')
  async get(@Param('id', ParseUUIDPipe) id: string) {
    const book = await this.db.book.findFirst({
      where: { id, deletedAt: null },
      include: {
        copies: {
          where: { deletedAt: null },
          select: { id: true, barcode: true, status: true },
        },
      },
    });
    if (!book) throw new ApiError('BOOK_NOT_FOUND', 'Book not found', 404);
    return book;
  }

  @Permit('books.create')
  @Post()
  async create(@Body() body: CreateBookDto, @Req() req: ApiRequest) {
    if (body.total_copies > 100)
      throw new ApiError('INVALID_COPIES', 'Maximum 100 initial copies');
    if (
      body.isbn &&
      (await this.db.book.findUnique({ where: { isbn: body.isbn } }))
    )
      throw new ApiError(
        'BOOK_EXISTS',
        'A book with this ISBN already exists. Add copies to that book.',
        409,
      );
    const info = body.isbn ? await lookup(body.isbn) : null;
    const title = body.title ?? info?.title;
    const authors = body.authors ?? info?.authors;
    if (!title?.trim() || !authors?.length)
      throw new ApiError('INVALID_BOOK', 'Title and authors are required');
    return this.db.$transaction(async (tx) => {
      const book = await tx.book.create({
        data: {
          isbn: body.isbn,
          title,
          authors,
          category: body.category,
          copies: {
            create: Array.from({ length: body.total_copies }, () => ({
              barcode: `LIB-${randomUUID()}`,
            })),
          },
        },
      });
      await tx.auditLog.create({
        data: {
          actorId: req.currentUser.id,
          action: 'books.create',
          resourceType: 'book',
          resourceId: book.id,
        },
      });
      return book;
    });
  }

  @Permit('books.edit')
  @Post(':id/copies')
  async addCopies(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: AddCopiesDto,
    @Req() req: ApiRequest,
  ) {
    if (body.count > 100)
      throw new ApiError('INVALID_COPIES', 'Maximum 100 copies at a time');
    await this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${`book:${id}`}))::text`;
      const book = await tx.book.findFirst({ where: { id, deletedAt: null } });
      if (!book) throw new ApiError('BOOK_NOT_FOUND', 'Book not found', 404);
      await tx.bookCopy.createMany({
        data: Array.from({ length: body.count }, () => ({
          bookId: id,
          barcode: `LIB-${randomUUID()}`,
        })),
      });
      await tx.auditLog.create({
        data: {
          actorId: req.currentUser.id,
          action: 'books.add_copies',
          resourceType: 'book',
          resourceId: id,
        },
      });
    });
    return { added: body.count };
  }

  @Permit('books.edit')
  @Patch(':id')
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: UpdateBookDto,
    @Req() req: ApiRequest,
  ) {
    await this.get(id);
    return this.db.$transaction(async (tx) => {
      const book = await tx.book.update({ where: { id }, data: body });
      await tx.auditLog.create({
        data: {
          actorId: req.currentUser.id,
          action: 'books.update',
          resourceType: 'book',
          resourceId: id,
        },
      });
      return book;
    });
  }

  @Permit('books.delete')
  @Delete(':id')
  async remove(@Param('id', ParseUUIDPipe) id: string, @Req() req: ApiRequest) {
    await this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${`book:${id}`}))::text`;
      const book = await tx.book.findFirst({ where: { id, deletedAt: null } });
      if (!book) throw new ApiError('BOOK_NOT_FOUND', 'Book not found', 404);
      if (
        await tx.loan.count({
          where: { copy: { bookId: id }, status: 'BORROWED', deletedAt: null },
        })
      )
        throw new ApiError('ACTIVE_LOANS', 'Book has active loans', 409);
      const deletedAt = new Date();
      await tx.book.update({ where: { id }, data: { deletedAt } });
      await tx.bookCopy.updateMany({
        where: { bookId: id },
        data: { deletedAt },
      });
      await tx.auditLog.create({
        data: {
          actorId: req.currentUser.id,
          action: 'books.delete',
          resourceType: 'book',
          resourceId: id,
        },
      });
    });
    return { id, deleted: true };
  }

  @Permit('books.edit')
  @Post(':id/cover')
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: 2 * 1024 * 1024 } }),
  )
  async upload(
    @Param('id', ParseUUIDPipe) id: string,
    @UploadedFile() file: Express.Multer.File,
    @Req() req: ApiRequest,
  ) {
    await this.get(id);
    if (!file) throw new ApiError('COVER_REQUIRED', 'Upload a file');
    const mime = imageType(file.buffer);
    if (!mime)
      throw new ApiError('INVALID_COVER', 'Use JPEG, PNG or WebP', 415);
    const max = Number(await setting(this.db, 'cover_max_size_bytes'));
    if (file.size > max)
      throw new ApiError('COVER_TOO_LARGE', 'Cover too large', 413);
    const bucket = process.env.S3_BUCKET;
    if (!bucket)
      throw new ApiError(
        'S3_NOT_CONFIGURED',
        'S3 bucket is not configured',
        503,
      );
    const key = `covers/${id}/${randomUUID()}`;
    await this.s3.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: key,
        Body: file.buffer,
        ContentType: mime,
      }),
    );
    await this.db.$transaction(async (tx) => {
      await tx.book.update({
        where: { id },
        data: { coverKey: key, coverMimeType: mime, coverSize: file.size },
      });
      await tx.auditLog.create({
        data: {
          actorId: req.currentUser.id,
          action: 'books.cover',
          resourceType: 'book',
          resourceId: id,
        },
      });
    });
    return { key, mime_type: mime, size: file.size };
  }

  @Permit('books.read')
  @Get(':id/cover')
  async cover(
    @Param('id', ParseUUIDPipe) id: string,
    @Res() response: Response,
  ) {
    const book = await this.get(id);
    if (!book.coverKey)
      throw new ApiError('COVER_NOT_FOUND', 'Cover not found', 404);
    const bucket = process.env.S3_BUCKET;
    if (!bucket)
      throw new ApiError(
        'S3_NOT_CONFIGURED',
        'S3 bucket is not configured',
        503,
      );
    const object = await this.s3.send(
      new GetObjectCommand({ Bucket: bucket, Key: book.coverKey }),
    );
    if (!object.Body)
      throw new ApiError('COVER_NOT_FOUND', 'Cover not found', 404);
    response.setHeader(
      'Content-Type',
      book.coverMimeType ?? 'application/octet-stream',
    );
    response.setHeader('Content-Length', String(book.coverSize ?? 0));
    response.send(Buffer.from(await object.Body.transformToByteArray()));
  }
}
