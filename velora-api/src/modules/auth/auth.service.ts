import { Injectable, Logger } from '@nestjs/common';
import { InjectConnection } from '@nestjs/sequelize';
import { compare, hash } from 'bcryptjs';
import { UniqueConstraintError, type Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { apiError } from '../../common/api-error';
import { PasswordResetToken, User } from '../../database/models';
import { MailService } from '../mail/mail.service';
import type { ChangePasswordDto } from './dto/change-password.dto';
import type { LoginDto } from './dto/login.dto';
import type { RegisterDto } from './dto/register.dto';
import type { ResetPasswordDto } from './dto/reset-password.dto';
import { hashToken, randomToken, TokenService, type ClientInfo } from './token.service';

const BCRYPT_COST = 12;
const RESET_TTL_MS = 30 * 60 * 1000;
const ADMIN_PASSWORD_LENGTH = 14;

type UserProfile = Pick<User, 'id' | 'fullName' | 'email' | 'phone' | 'role'>;

/** What users see of their own account. */
export const toProfile = ({ id, fullName, email, phone, role }: User): UserProfile => ({
  id,
  fullName,
  email,
  phone,
  role,
});

export interface Session {
  refreshToken: string;
  body: {
    accessToken: string;
    user: UserProfile;
  };
}

const invalidResetToken = () =>
  apiError(400, 'INVALID_RESET_TOKEN', 'This reset link is invalid or has expired.');

/** Not 401: the web app would take that for the end of the session. */
const wrongPassword = () => {
  const message = 'Your current password is not correct.';
  return apiError(400, 'WRONG_PASSWORD', message, [
    { field: 'currentPassword', messages: [message] },
  ]);
};

const isUsable = (token: PasswordResetToken, user: User) =>
  !token.usedAt && token.expiresAt > new Date() && user.isActive;

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  /** Compared against when the email is unknown, so that takes as long as a wrong password. */
  private readonly dummyHash = hash('no such account', BCRYPT_COST);

  constructor(
    private readonly tokens: TokenService,
    private readonly mail: MailService,
    @InjectConnection() private readonly sequelize: Sequelize,
  ) {}

  async register({ password, ...dto }: RegisterDto, client: ClientInfo): Promise<Session> {
    const passwordHash = await hash(password, BCRYPT_COST);
    const user = await User.create({ ...dto, passwordHash, role: 'CUSTOMER' }).catch(
      (error: unknown) => {
        if (error instanceof UniqueConstraintError) {
          throw apiError(409, 'EMAIL_TAKEN', 'An account with this email already exists.');
        }
        throw error;
      },
    );
    return this.startSession(user, client);
  }

  async login({ email, password }: LoginDto, client: ClientInfo): Promise<Session> {
    const user = await User.findOne({ where: { email } });
    const matches = await compare(password, user?.passwordHash ?? (await this.dummyHash));
    if (!user?.isActive || !matches) {
      throw apiError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
    }
    await user.update({ lastLoginAt: new Date() });
    return this.startSession(user, client);
  }

  async refresh(token: string, client: ClientInfo): Promise<Session> {
    const { user, refreshToken } = await this.tokens.rotate(token, client);
    return this.toSession(user, refreshToken);
  }

  /** Doesn't wait for the email: the delay would reveal that the account exists. */
  async forgotPassword(email: string): Promise<void> {
    const user = await User.findOne({ where: { email, isActive: true } });
    if (!user) return;
    this.sendResetLink(user).catch((error: unknown) => {
      this.logger.error(
        'Could not send a password reset email',
        error instanceof Error ? error.stack : String(error),
      );
    });
  }

  async resetPassword({ token, password }: ResetPasswordDto): Promise<void> {
    const found = await PasswordResetToken.findOne({ where: { tokenHash: hashToken(token) } });
    const owner = found && (await User.findByPk(found.userId));
    if (!found || !owner || !isUsable(found, owner)) throw invalidResetToken();
    if (owner.role === 'ADMIN' && password.length < ADMIN_PASSWORD_LENGTH) {
      throw apiError(
        400,
        'WEAK_PASSWORD',
        `Admin passwords need at least ${ADMIN_PASSWORD_LENGTH} characters.`,
      );
    }
    const passwordHash = await hash(password, BCRYPT_COST); // slow, so before taking locks

    await this.sequelize.transaction(async (transaction) => {
      const user = await User.findByPk(owner.id, { transaction, lock: true });
      const row = await PasswordResetToken.findByPk(found.id, { transaction, lock: true });
      if (!user || !row || !isUsable(row, user)) throw invalidResetToken();
      await this.setPassword(user, passwordHash, transaction);
    });
  }

  /** Ends every session of the user and starts a new one for this device. */
  async changePassword(
    userId: number,
    { currentPassword, password }: ChangePasswordDto,
    client: ClientInfo,
  ): Promise<Session> {
    const found = await User.findByPk(userId);
    const matches = found?.isActive && (await compare(currentPassword, found.passwordHash));
    if (!matches) throw wrongPassword();
    const passwordHash = await hash(password, BCRYPT_COST); // slow, so before taking locks

    return this.sequelize.transaction(async (transaction) => {
      const user = await User.findByPk(userId, { transaction, lock: true });
      // Another request may have changed it since the check.
      if (!user?.isActive || user.passwordHash !== found.passwordHash) throw wrongPassword();
      await this.setPassword(user, passwordHash, transaction);
      const refreshToken = await this.tokens.issueRefreshToken(userId, client, transaction);
      return this.toSession(user, refreshToken);
    });
  }

  /** Also cancels reset links and ends every session. Needs the user to be locked. */
  private async setPassword(
    user: User,
    passwordHash: string,
    transaction: Transaction,
  ): Promise<void> {
    await user.update({ passwordHash }, { transaction });
    await PasswordResetToken.update(
      { usedAt: new Date() },
      { where: { userId: user.id, usedAt: null }, transaction },
    );
    await this.tokens.revokeAll(user.id, transaction);
  }

  private async sendResetLink(user: User): Promise<void> {
    const token = randomToken();
    await this.sequelize.transaction(async (transaction) => {
      await User.findByPk(user.id, { transaction, lock: true });
      await PasswordResetToken.update(
        { usedAt: new Date() },
        { where: { userId: user.id, usedAt: null }, transaction },
      );
      await PasswordResetToken.create(
        {
          userId: user.id,
          tokenHash: hashToken(token),
          expiresAt: new Date(Date.now() + RESET_TTL_MS),
        },
        { transaction },
      );
    });
    await this.mail.sendPasswordReset(user, token);
  }

  private async startSession(user: User, client: ClientInfo): Promise<Session> {
    return this.toSession(user, await this.tokens.issueRefreshToken(user.id, client));
  }

  private async toSession(user: User, refreshToken: string): Promise<Session> {
    const accessToken = await this.tokens.signAccessToken(user);
    return { refreshToken, body: { accessToken, user: toProfile(user) } };
  }
}
