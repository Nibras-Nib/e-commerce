import type { JSX, ReactNode } from 'react';
import { Link } from 'react-router';

import { Button } from '@/components/ui/button';

type HeroProps = {
  /** The visual beside the headline; the home page passes the category tray. */
  aside: ReactNode;
};

export function Hero({ aside }: HeroProps): JSX.Element {
  return (
    <section className="mx-auto grid max-w-7xl items-center gap-10 px-4 pt-10 pb-16 sm:px-6 md:pt-16 md:pb-24 lg:grid-cols-[1fr_minmax(0,34rem)] lg:gap-16 lg:px-8">
      <div className="flex flex-col items-start gap-6">
        <h1 className="font-heading text-[clamp(3rem,9vw,6.5rem)] leading-[0.95] font-medium tracking-[-0.02em] text-balance [font-variation-settings:'opsz'_96]">
          Everyday gold, made to stay
        </h1>
        <p className="max-w-[36ch] text-lg leading-relaxed text-muted-foreground">
          Rings, earrings, chains and anklets to wear every day. Order without an account and pay
          cash when it arrives.
        </p>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3 pt-2">
          <Button asChild size="lg" className="h-12 rounded-full px-7 text-base">
            <Link to="/products">Shop all jewelry</Link>
          </Button>
          <a
            href="#ordering"
            className="text-base underline decoration-gold-deep underline-offset-[6px] hover:decoration-2"
          >
            How ordering works
          </a>
        </div>
      </div>
      {aside}
    </section>
  );
}
