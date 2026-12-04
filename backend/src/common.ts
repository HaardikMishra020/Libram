import {
  ArgumentsHost,
  CallHandler,
  Catch,
  ExecutionContext,
  ExceptionFilter,
  HttpException,
  Injectable,
  NestInterceptor,
  CanActivate,
  SetMetadata,
  ValidationPipe,
  Logger,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Reflector } from '@nestjs/core';
import { Request, Response } from 'express';
import { map, Observable } from 'rxjs';
import { PrismaService } from '../prisma/prisma.service';

export class ApiError extends HttpException {
  constructor(
    public readonly code: string,
    message: string,
    status = 400,
  ) {
    super(message, status);
  }
}

@Catch()
export class ApiFilter implements ExceptionFilter {
  private readonly logger = new Logger(ApiFilter.name);
  catch(error: unknown, host: ArgumentsHost) {
    const response = host.switchToHttp().getResponse<Response>();
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      response.status(409).json({
        success: false,
        error: { code: 'DUPLICATE', message: 'Record already exists' },
      });
      return;
    }
    const status = error instanceof HttpException ? error.getStatus() : 500;
    const body = error instanceof HttpException ? error.getResponse() : null;
    const detail =
      typeof body === 'object' && body && 'message' in body
        ? body.message
        : null;
    const message =
      error instanceof ApiError
        ? error.message
        : status === 500
          ? 'Internal server error'
          : Array.isArray(detail)
            ? detail.join('; ')
            : String(detail ?? (error as HttpException).message);
    if (status === 500)
      this.logger.error(error instanceof Error ? error.stack : String(error));
    response.status(status).json({
      success: false,
      error: {
        code:
          error instanceof ApiError
            ? error.code
            : status === 400
              ? 'VALIDATION_ERROR'
              : `HTTP_${status}`,
        message,
      },
    });
  }
}

@Injectable()
export class Envelope implements NestInterceptor {
  intercept(
    _context: ExecutionContext,
    next: CallHandler,
  ): Observable<unknown> {
    return next.handle().pipe(map((data) => ({ success: true, data })));
  }
}

export const Public = () => SetMetadata('public', true);
export const Permit = (key: string) => SetMetadata('permission', key);
export type CurrentUser = {
  id: string;
  role: string;
  memberId: string | null;
  scope: 'ALL' | 'OWN';
  landingScreen: string;
  permissions: { key: string; scope: 'ALL' | 'OWN' }[];
};
export type ApiRequest = Request & { currentUser: CurrentUser };

declare module 'express-session' {
  interface SessionData {
    userId?: string;
  }
}

@Injectable()
export class AccessGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly db: PrismaService,
  ) {}
  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (
      this.reflector.getAllAndOverride<boolean>('public', [
        context.getHandler(),
        context.getClass(),
      ])
    )
      return true;
    const request = context.switchToHttp().getRequest<ApiRequest>();
    const id = request.session?.userId;
    if (!id) throw new ApiError('UNAUTHENTICATED', 'Sign in required', 401);
    const user = await this.db.user.findFirst({
      where: { id, deletedAt: null },
      include: {
        member: true,
        role: { include: { permissions: { include: { permission: true } } } },
      },
    });
    if (!user || (user.member && user.member.deletedAt))
      throw new ApiError('UNAUTHENTICATED', 'Sign in required', 401);
    const key = this.reflector.getAllAndOverride<string>('permission', [
      context.getHandler(),
      context.getClass(),
    ]);
    const grant = user.role.permissions.find((p) => p.permission.key === key);
    if (!key || !grant)
      throw new ApiError('FORBIDDEN', 'Permission denied', 403);
    request.currentUser = {
      id: user.id,
      role: user.role.name,
      memberId: user.member?.id ?? null,
      scope: grant.scope,
      landingScreen: user.role.landingScreen,
      permissions: user.role.permissions.map((p) => ({
        key: p.permission.key,
        scope: p.scope,
      })),
    };
    return true;
  }
}

export const validationPipe = new ValidationPipe({
  transform: true,
  whitelist: true,
  forbidNonWhitelisted: true,
});
export function paging(page?: string, limit?: string) {
  const p = page === undefined ? 1 : Number(page);
  const l = limit === undefined ? 20 : Number(limit);
  if (
    !Number.isSafeInteger(p) ||
    p < 1 ||
    p > 1000000 ||
    !Number.isSafeInteger(l) ||
    l < 1 ||
    l > 100
  )
    throw new ApiError(
      'INVALID_PAGE',
      'page must be positive and limit must be 1–100',
    );
  return { skip: (p - 1) * l, take: l, page: p, limit: l };
}
