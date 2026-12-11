import { Body, Controller, HttpCode, Post, Req, Res, UseGuards } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Throttle } from '@nestjs/throttler';
import type { CookieOptions, Request, Response } from 'express';
import { apiError } from '../../common/api-error';
import { OriginGuard } from '../../common/guards/origin.guard';
import { AuthService, type Session } from './auth.service';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { REFRESH_COOKIE, REFRESH_TTL_MS, refreshCookieOptions } from './refresh-cookie';
import { TokenService, type ClientInfo } from './token.service';

const LimitPer15Min = (limit: number) => Throttle({ default: { limit, ttl: 15 * 60_000 } });

const clientInfo = (req: Request): ClientInfo => ({
  ip: req.ip,
  userAgent: req.headers['user-agent'],
});

function refreshTokenOf(req: Request): string | undefined {
  const value = (req.cookies as Record<string, unknown>)[REFRESH_COOKIE];
  return typeof value === 'string' && value ? value : undefined;
}

@Controller('auth')
export class AuthController {
  private readonly cookieOptions: CookieOptions;

  constructor(
    private readonly auth: AuthService,
    private readonly tokens: TokenService,
    config: ConfigService,
  ) {
    this.cookieOptions = refreshCookieOptions(
      config.get<string>('NODE_ENV'),
      config.get<string>('COOKIE_DOMAIN'),
    );
  }

  @Post('register')
  @LimitPer15Min(5)
  async register(
    @Body() dto: RegisterDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<Session['body']> {
    return this.respond(res, await this.auth.register(dto, clientInfo(req)));
  }

  @Post('login')
  @HttpCode(200)
  @LimitPer15Min(5)
  async login(
    @Body() dto: LoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<Session['body']> {
    return this.respond(res, await this.auth.login(dto, clientInfo(req)));
  }

  @Post('refresh')
  @HttpCode(200)
  @LimitPer15Min(20)
  @UseGuards(OriginGuard)
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<Session['body']> {
    const token = refreshTokenOf(req);
    if (!token) throw apiError(401, 'INVALID_REFRESH_TOKEN', 'Please log in to continue.');
    return this.respond(res, await this.auth.refresh(token, clientInfo(req)));
  }

  /** Needs only the cookie, so it works after the access token expires. */
  @Post('logout')
  @HttpCode(200)
  @UseGuards(OriginGuard)
  async logout(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ message: string }> {
    const token = refreshTokenOf(req);
    if (token) await this.tokens.revoke(token);
    res.clearCookie(REFRESH_COOKIE, this.cookieOptions);
    return { message: 'You have been logged out.' };
  }

  @Post('forgot-password')
  @HttpCode(200)
  @LimitPer15Min(3)
  async forgotPassword(@Body() { email }: ForgotPasswordDto): Promise<{ message: string }> {
    await this.auth.forgotPassword(email);
    return { message: 'If an account exists, a reset link has been sent' };
  }

  @Post('reset-password')
  @HttpCode(200)
  @LimitPer15Min(5)
  async resetPassword(@Body() dto: ResetPasswordDto): Promise<{ message: string }> {
    await this.auth.resetPassword(dto);
    return { message: 'Your password has been changed. Please log in.' };
  }

  private respond(res: Response, { refreshToken, body }: Session): Session['body'] {
    res.cookie(REFRESH_COOKIE, refreshToken, { ...this.cookieOptions, maxAge: REFRESH_TTL_MS });
    return body;
  }
}
