import type { ReactNode } from 'react';

/** The centered card of the login, registration and password pages. */
export function AuthCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="container-page py-8 lg:py-16">
      <div className="mx-auto max-w-[420px] border border-line bg-surface p-5 sm:p-8">
        <h1 className="mb-6 text-center heading-lg">{title}</h1>
        {children}
      </div>
    </div>
  );
}
