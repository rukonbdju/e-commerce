import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { UserRole } from '../../database/models/user.model';
import { apiError } from '../api-error';
import type { AuthRequest } from '../decorators/current-user.decorator';

export interface AccessTokenPayload {
  sub: number;
  role: UserRole;
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(private readonly jwt: JwtService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<AuthRequest>();
    const token = /^Bearer (\S+)$/i.exec(req.headers.authorization ?? '')?.[1];
    try {
      const { sub, role } = await this.jwt.verifyAsync<AccessTokenPayload>(token ?? '', {
        algorithms: ['HS256'],
      });
      req.user = { id: sub, role };
    } catch {
      throw apiError(401, 'UNAUTHORIZED', 'Please log in to continue.');
    }
    return true;
  }
}
