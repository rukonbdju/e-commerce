import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { AuthRequest } from '../../common/decorators/current-user.decorator';

/** A customer, or a guest who may have a cart token. */
export interface CartOwner {
  userId?: number;
  cartToken?: string;
}

/** Whose cart the request is about. Admins don't have carts, so they count as guests. */
export const CurrentCartOwner = createParamDecorator(
  (_data: unknown, context: ExecutionContext): CartOwner => {
    const req = context.switchToHttp().getRequest<AuthRequest>();
    return {
      userId: req.user?.role === 'CUSTOMER' ? req.user.id : undefined,
      cartToken: req.get('X-Cart-Token') || undefined,
    };
  },
);
