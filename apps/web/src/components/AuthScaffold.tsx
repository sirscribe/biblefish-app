import { Wordmark } from "@/components/Mark";

/**
 * The sign-in card, on its own page.
 *
 * Forgot-password and reset-password are not the landing page, but they are
 * the same door: Navy ground, the same card, the same fields. The wordmark
 * goes home, which is where sign-in lives.
 */
export function AuthScaffold({
  title,
  lede,
  children,
}: {
  title: string;
  lede?: string;
  children: React.ReactNode;
}) {
  return (
    <main className="flex min-h-dvh flex-col bg-deep text-on-deep">
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-[var(--spacing-gutter)] py-10 sm:px-8">
        <a href="/" className="mb-8 inline-flex w-fit">
          <Wordmark surface="dark" className="h-10.5 w-auto" />
        </a>
        <div className="rounded-[var(--radius-card)] border border-white/15 bg-deep-soft p-6 sm:p-7">
          <h1 className="text-[length:var(--text-title)] font-semibold tracking-tight">{title}</h1>
          {lede ? (
            <p className="mt-2 text-[length:var(--text-small)] leading-relaxed text-on-deep-soft">
              {lede}
            </p>
          ) : null}
          <div className="mt-6">{children}</div>
        </div>
      </div>
    </main>
  );
}
