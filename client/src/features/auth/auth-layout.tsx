import type { JSX, ReactNode } from 'react';

type AuthLayoutProps = {
  title: string;
  intro: string;
  /** Line set on the velvet panel beside the form. */
  panelLine: string;
  children: ReactNode;
  footer: ReactNode;
};

/**
 * Sign-in and sign-up share this split: a velvet "jewelry tray" panel with a gold ring
 * on large screens, and a plain left-aligned form column.
 */
export function AuthLayout({
  title,
  intro,
  panelLine,
  children,
  footer,
}: AuthLayoutProps): JSX.Element {
  return (
    <section className="mx-auto grid max-w-7xl gap-10 px-4 py-10 sm:px-6 md:py-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,28rem)] lg:gap-20 lg:px-8">
      <div
        aria-hidden="true"
        className="relative hidden min-h-[34rem] overflow-hidden rounded-[2rem] bg-velvet-deep lg:block"
      >
        <div className="absolute top-1/2 left-1/2 size-[26rem] -translate-x-1/2 -translate-y-1/2 rounded-full border-[10px] border-gold/80 shadow-[inset_0_0_0_1px_var(--gold-soft)]" />
        <div className="absolute top-1/2 left-1/2 size-[26rem] -translate-x-[38%] -translate-y-[58%] rounded-full border border-gold-soft/25" />
        <p className="absolute right-10 bottom-10 left-10 font-heading text-4xl leading-tight font-medium text-gold-soft [font-variation-settings:'opsz'_72]">
          {panelLine}
        </p>
      </div>

      <div className="flex flex-col justify-center gap-8">
        <div className="flex flex-col gap-3">
          <h1 className="font-heading text-[clamp(2.5rem,6vw,3.5rem)] leading-none font-medium tracking-[-0.02em] [font-variation-settings:'opsz'_72]">
            {title}
          </h1>
          <p className="max-w-[40ch] text-base leading-relaxed text-muted-foreground">{intro}</p>
        </div>
        {children}
        <div className="text-sm text-muted-foreground">{footer}</div>
      </div>
    </section>
  );
}
