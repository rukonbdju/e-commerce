import type { ReactNode } from 'react';

/** A page of text at a comfortable reading width. */
export function TrustPage({
  title,
  intro,
  children,
}: {
  title: string;
  intro?: ReactNode;
  children: ReactNode;
}) {
  return (
    <article className="container-page max-w-[768px]! py-12">
      <h1 className="heading-lg">{title}</h1>
      {intro && <p className="mt-3 body-base text-ink-soft">{intro}</p>}
      <div className="mt-8 space-y-8 body-base">{children}</div>
    </article>
  );
}

export function TextSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3 [&_a]:underline [&_a]:underline-offset-4 [&_ul]:list-disc [&_ul]:space-y-1.5 [&_ul]:pl-5">
      <h2 className="heading-sm">{title}</h2>
      {children}
    </section>
  );
}
