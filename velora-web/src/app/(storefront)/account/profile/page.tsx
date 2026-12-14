import type { Metadata } from 'next';
import { ProfileForms } from '@/components/storefront/profile-forms';

export const metadata: Metadata = { title: 'Profile' };

export default function ProfilePage() {
  return (
    <>
      <h1 className="mb-6 heading-lg">Profile</h1>
      <ProfileForms />
    </>
  );
}
