import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import type { UserRole } from '../../database/models/user.model';

export interface AuthUser {
  id: number;
  role: UserRole;
}

/** A request that may have passed JwtAuthGuard. */
export interface AuthRequest extends Request {
  user?: AuthUser;
}

/** The logged-in user. Use only behind JwtAuthGuard. */
export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext) =>
    context.switchToHttp().getRequest<AuthRequest>().user,
);
