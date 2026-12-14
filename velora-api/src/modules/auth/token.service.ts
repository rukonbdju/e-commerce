import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectConnection } from '@nestjs/sequelize';
import { createHash, randomBytes } from 'node:crypto';
import type { Request } from 'express';
import type { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { apiError } from '../../common/api-error';
import type { AccessTokenPayload } from '../../common/guards/jwt-auth.guard';
import { RefreshToken, User } from '../../database/models';
import { REFRESH_TTL_MS } from './refresh-cookie';

/** Where a session was started, kept for auditing. */
export interface ClientInfo {
  ip?: string;
  userAgent?: string;
}

export const clientInfo = (req: Request): ClientInfo => ({
  ip: req.ip,
  userAgent: req.headers['user-agent'],
});

export const randomToken = () => randomBytes(64).toString('base64url');

/** Tokens are random, so a plain hash is enough to make a leaked table useless. */
export const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

@Injectable()
export class TokenService {
  constructor(
    private readonly jwt: JwtService,
    @InjectConnection() private readonly sequelize: Sequelize,
  ) {}

  signAccessToken({ id, role }: User): Promise<string> {
    return this.jwt.signAsync({ sub: id, role } satisfies AccessTokenPayload);
  }

  async issueRefreshToken(
    userId: number,
    client: ClientInfo,
    transaction?: Transaction,
  ): Promise<string> {
    const token = randomToken();
    await RefreshToken.create(
      {
        userId,
        tokenHash: hashToken(token),
        ipAddress: client.ip?.slice(0, 45) ?? null,
        userAgent: client.userAgent?.slice(0, 255) ?? null,
        expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
      },
      { transaction },
    );
    return token;
  }

  /** Swaps a refresh token for a new one. A reused token ends all of the user's sessions. */
  async rotate(token: string, client: ClientInfo): Promise<{ user: User; refreshToken: string }> {
    const found = await RefreshToken.findOne({ where: { tokenHash: hashToken(token) } });
    // Null means rejected. Throwing inside the transaction would undo the revocation.
    const result =
      found &&
      (await this.sequelize.transaction(async (transaction) => {
        // Always lock the user first, so session changes for one user can't deadlock.
        const user = await User.findByPk(found.userId, { transaction, lock: true });
        const row = await RefreshToken.findByPk(found.id, { transaction, lock: true });
        if (!user || !row) return null;
        if (row.revokedAt) {
          await this.revokeAll(user.id, transaction);
          return null;
        }
        if (!user.isActive || row.expiresAt <= new Date()) return null;
        await row.update({ revokedAt: new Date() }, { transaction });
        return { user, refreshToken: await this.issueRefreshToken(user.id, client, transaction) };
      }));
    if (!result) {
      throw apiError(401, 'INVALID_REFRESH_TOKEN', 'Your session has ended. Please log in again.');
    }
    return result;
  }

  async revoke(token: string): Promise<void> {
    await RefreshToken.update(
      { revokedAt: new Date() },
      { where: { tokenHash: hashToken(token), revokedAt: null } },
    );
  }

  async revokeAll(userId: number, transaction: Transaction): Promise<void> {
    await RefreshToken.update(
      { revokedAt: new Date() },
      { where: { userId, revokedAt: null }, transaction },
    );
  }
}
