import { create } from 'zustand';
import { writeStored } from '@/lib/storage';

export interface SessionUser {
  id: number;
  fullName: string;
  email: string;
  phone: string | null;
  role: 'ADMIN' | 'CUSTOMER';
}

export interface Session {
  accessToken: string;
  user: SessionUser;
}

interface AuthState {
  /** In memory only; after a reload the refresh cookie brings it back. */
  session: Session | null;
  /** True once the API said there is no session, as opposed to not having asked yet. */
  signedOut: boolean;
}

export const useAuth = create<AuthState>(() => ({ session: null, signedOut: false }));

/**
 * Holds the ID of the customer who is logged in. It proves nothing: it only saves guests a
 * request for their session on every page load, and tells other tabs about a login or logout.
 */
export const CUSTOMER_KEY = 'velora-customer';

export function setSession(session: Session | null): void {
  const user = session?.user;
  writeStored('local', CUSTOMER_KEY, user?.role === 'CUSTOMER' ? String(user.id) : null);
  useAuth.setState({ session, signedOut: session === null });
}
