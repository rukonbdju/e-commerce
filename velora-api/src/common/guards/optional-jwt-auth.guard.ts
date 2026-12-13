import { ExecutionContext, Injectable } from '@nestjs/common';
import type { AuthRequest } from '../decorators/current-user.decorator';
import { JwtAuthGuard } from './jwt-auth.guard';

/** Lets guests through. A token that is sent must still be valid, so the web app renews it. */
@Injectable()
export class OptionalJwtAuthGuard extends JwtAuthGuard {
  override async canActivate(context: ExecutionContext): Promise<boolean> {
    const { headers } = context.switchToHttp().getRequest<AuthRequest>();
    return headers.authorization === undefined || super.canActivate(context);
  }
}
