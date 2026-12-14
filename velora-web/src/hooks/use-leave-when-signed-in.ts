'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { useAuth } from '@/store/auth';

/**
 * Leaves a login page once there is a session, new or restored: customers go to `next` and the
 * store owner to the admin area. Returns true while on the way.
 */
export function useLeaveWhenSignedIn(next: string): boolean {
  const router = useRouter();
  const role = useAuth(({ session }) => session?.user.role);

  useEffect(() => {
    if (role) router.replace(role === 'ADMIN' ? '/admin' : next);
  }, [role, next, router]);

  return role !== undefined;
}
