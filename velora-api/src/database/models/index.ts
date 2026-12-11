import { Address } from './address.model';
import { BlacklistedPhone } from './blacklisted-phone.model';
import { PasswordResetToken } from './password-reset-token.model';
import { RefreshToken } from './refresh-token.model';
import { User } from './user.model';

/** Every model, registered by DatabaseModule. */
export const models = [Address, BlacklistedPhone, PasswordResetToken, RefreshToken, User];

export { Address, BlacklistedPhone, PasswordResetToken, RefreshToken, User };
