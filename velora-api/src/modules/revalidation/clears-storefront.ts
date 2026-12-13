import {
  Injectable,
  mixin,
  UseInterceptors,
  type CallHandler,
  type ExecutionContext,
  type NestInterceptor,
} from '@nestjs/common';
import type { Request } from 'express';
import { mergeMap, type Observable } from 'rxjs';
import { RevalidationService } from './revalidation.service';

type Clear = (
  revalidation: RevalidationService,
  request: Request,
  result: unknown,
) => void | Promise<void>;

/** Runs after each successful request that is not a GET. */
function afterChange(clear: Clear) {
  @Injectable()
  class AfterChangeInterceptor implements NestInterceptor {
    constructor(private readonly revalidation: RevalidationService) {}

    intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
      const request = context.switchToHttp().getRequest<Request>();
      if (request.method === 'GET') return next.handle();
      return next.handle().pipe(
        mergeMap(async (result: unknown) => {
          await clear(this.revalidation, request, result);
          return result;
        }),
      );
    }
  }
  return UseInterceptors(mixin(AfterChangeInterceptor));
}

/** For admin controllers whose changes affect all storefront pages with these tags. */
export const ClearsStorefront = (...tags: string[]) =>
  afterChange((revalidation) => revalidation.clear(tags));

/** For admin controllers of one product, which is the `:id` of the route or the new product. */
export const ClearsProduct = () =>
  afterChange((revalidation, { params }, result) =>
    revalidation.clearProduct(Number(params.id ?? (result as { id: number }).id)),
  );
