import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { Transaction } from 'sequelize';
import type { AuthRequest } from '../../common/decorators/current-user.decorator';
import { AuditLog } from '../../database/models';

/** The admin behind a change, for the ledger and the audit log. */
export interface Actor {
  adminId: number;
  ip?: string;
}

/** Use only on AdminOnly controllers. */
export const CurrentActor = createParamDecorator((_data: unknown, context: ExecutionContext) => {
  const { user, ip } = context.switchToHttp().getRequest<AuthRequest>();
  return { adminId: user!.id, ip } satisfies Actor;
});

interface AuditEntry {
  action: string;
  entityType: string;
  entityId?: number;
  payload?: Record<string, unknown>;
}

/** Runs in the transaction of the change, so neither is saved without the other. */
export async function recordAudit(
  { adminId, ip }: Actor,
  entry: AuditEntry,
  transaction: Transaction,
): Promise<void> {
  await AuditLog.create({ adminId, ipAddress: ip, ...entry }, { transaction });
}
