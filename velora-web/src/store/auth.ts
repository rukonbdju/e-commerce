import { create } from 'zustand';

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

export const setSession = (session: Session | null) =>
  useAuth.setState({ session, signedOut: session === null });
