import type { ReactNode } from 'react';

/** The centered card of the login, registration and password pages. */
export function AuthCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="container-page py-10 lg:py-20">
      <div className="mx-auto max-w-[460px] rounded border border-line bg-surface p-6 shadow-[0_24px_60px_-40px_rgb(26_26_26/0.45)] sm:p-10">
        <h1 className="mb-6 text-center heading-lg">{title}</h1>
        {children}
      </div>
    </div>
  );
}
