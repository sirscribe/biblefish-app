import { cookies } from "next/headers";
import { isStaff, readAccount } from "@/lib/accounts";
import { AuthPanel } from "@/components/AuthPanel";
import { Wordmark } from "@/components/Mark";
import { SignOut } from "@/components/SignOut";
import { SESSION_COOKIE_NAME } from "@/lib/session";

/**
 * The front door.
 *
 * The pitch and the account form live on the same page. Anyone already inside
 * gets a way back to the conversation; the wordmark on that page still returns
 * here, so this stays readable.
 *
 * Every colour and typeface here comes from theme.css. See that file to
 * redesign.
 */
export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ password?: string }>;
}) {
  const jar = await cookies();
  const [{ password }, account] = await Promise.all([
    searchParams,
    readAccount(jar.get(SESSION_COOKIE_NAME)?.value),
  ]);
  const passwordUpdated = password === "updated" && !account;

  return (
    <main className="flex min-h-dvh flex-col bg-deep text-on-deep">
      <div className="relative flex flex-1 flex-col">
        {/*
         * Wide plate as the hero ground, full-bleed, faded downward into
         * Navy. The copy is a column in the upper band, on every width.
         */}
        <div className="hero-art-frame" aria-hidden="true">
          <img
            src="/art/explore-the-bible-wide.jpg"
            alt=""
            fetchPriority="high"
            className="hero-art"
          />
          <div className="hero-art-wash" />
        </div>

        <div className="relative mx-auto flex w-full max-w-[68rem] flex-1 flex-col px-[var(--spacing-gutter)] sm:px-8">
          <header className="flex items-center justify-between py-6">
          <Wordmark surface="dark" className="h-10.5 w-auto" />
          {account && (
            <div className="flex items-center gap-1">
              <a
                href="/explore"
                className="rounded-[var(--radius-chip)] px-3 py-1.5 text-[length:var(--text-small)] text-on-deep-soft transition-colors hover:text-on-deep"
              >
                Continue
              </a>
              <SignOut className="rounded-[var(--radius-chip)] px-3 py-1.5 text-[length:var(--text-small)] text-on-deep-soft transition-colors hover:text-on-deep" />
            </div>
          )}
          </header>

          <section className="flex flex-1 flex-col justify-center py-10 sm:py-14 lg:justify-start lg:py-8">
            <div className="min-w-0 lg:max-w-[36rem]">
            <p className="mb-5 text-[length:var(--text-small)] font-medium uppercase tracking-[0.18em] text-accent">
              In private alpha
            </p>

            <h1 className="max-w-[18ch] text-[length:var(--text-display)] font-semibold leading-[1.05] tracking-tight">
              Fall in love with exploring the Bible.
            </h1>

            <p className="voice mt-7 max-w-[var(--width-reading)] text-[length:var(--text-reading)] text-on-deep-soft lg:text-on-deep">
              Most Bible apps are built around getting through it — read today&rsquo;s chapter, check
              the box. Biblefish is built around wondering about it. An AI guide that asks more than it
              tells, and sends you into the text rather than standing between you and it.
            </p>

            <p className="mt-6 max-w-[var(--width-reading)] text-on-deep-soft lg:text-on-deep">
              A reading plan hands you a fish.
              <span className="font-semibold text-on-deep"> Biblefish teaches you to fish.</span>
            </p>

            <div
              id="enter"
              className="mt-10 max-w-md scroll-mt-8 rounded-[var(--radius-card)] border border-white/15 bg-deep-soft p-6 sm:p-7"
            >
              {passwordUpdated && (
                <p
                  role="status"
                  className="mb-4 rounded-[var(--radius-input)] border border-white/15 bg-white/5 px-3 py-2 text-[length:var(--text-small)] text-on-deep"
                >
                  Your password is updated. Sign in with it.
                </p>
              )}
              {account ? (
                <div>
                  <p className="voice text-on-deep-soft">Welcome back, {account.displayName}.</p>
                  <div className="mt-5 flex flex-wrap gap-3">
                    <a
                      href="/explore"
                      className="inline-block rounded-[var(--radius-input)] bg-accent px-5 py-3 font-semibold text-[color:var(--color-deep)] transition-opacity hover:opacity-90"
                    >
                      Continue
                    </a>
                    {isStaff(account.role) && (
                      <a
                        href="/admin"
                        className="inline-block rounded-[var(--radius-input)] border border-white/15 px-5 py-3 font-semibold text-on-deep transition-colors hover:border-white/30"
                      >
                        Review
                      </a>
                    )}
                  </div>
                </div>
              ) : (
                <AuthPanel />
              )}
            </div>
            </div>
          </section>
        </div>
      </div>

      <div className="relative mx-auto w-full max-w-[68rem] px-[var(--spacing-gutter)] sm:px-8">
        <section className="grid gap-px overflow-hidden rounded-[var(--radius-card)] border border-white/10 bg-white/10 sm:grid-cols-3">
          {[
            {
              title: "Start from a stray thought",
              body: "“Manna sounds a bit like money — is that a coincidence?” is a perfectly good place to begin a serious Bible study.",
            },
            {
              title: "Every verse verified",
              body: "The guide never types Scripture from memory. It cites a reference; we supply the words from our own database, word for word.",
            },
            {
              title: "Worth sharing",
              body: "Conversations that land become something you can send to your small group — the way a good one already gets forwarded.",
            },
          ].map((card) => (
            <div key={card.title} className="bg-deep p-6">
              <h2 className="text-[length:var(--text-body)] font-semibold">{card.title}</h2>
              <p className="mt-2 text-[length:var(--text-small)] leading-relaxed text-on-deep-soft">
                {card.body}
              </p>
            </div>
          ))}
        </section>

        <footer className="flex flex-col gap-2 py-8 text-[length:var(--text-micro)] text-on-deep-soft sm:flex-row sm:items-center sm:justify-between">
          <p>
            Scripture from the Berean Standard Bible, public domain. Biblefish is free, and Scripture
            is never paywalled.
          </p>
          <p>biblefish.org</p>
        </footer>
      </div>
    </main>
  );
}
