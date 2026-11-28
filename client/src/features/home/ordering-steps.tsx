import type { JSX } from 'react';

const STEPS = [
  {
    title: 'Add to your bag',
    body: 'No account needed. Your bag stays saved on this device.',
  },
  {
    title: 'Place your order',
    body: 'Enter your name, phone number and address on the cart page.',
  },
  {
    title: 'We call to confirm',
    body: 'Our team calls you to check the order before anything ships.',
  },
  {
    title: 'Pay on delivery',
    body: 'Pay in cash when your jewelry arrives at your door.',
  },
] as const;

// The order flow from docs/database.md, told from the customer's side. It is a real sequence,
// so the steps are an ordered list with numerals.
export function OrderingSteps(): JSX.Element {
  return (
    <section
      id="ordering"
      aria-labelledby="ordering-heading"
      className="mx-auto max-w-7xl scroll-mt-8 px-4 py-16 sm:px-6 md:py-24 lg:px-8"
    >
      <h2
        id="ordering-heading"
        className="mb-10 font-heading text-3xl font-medium tracking-[-0.01em] md:text-4xl"
      >
        How ordering works
      </h2>
      <ol className="grid gap-x-8 gap-y-10 border-t border-border pt-10 sm:grid-cols-2 lg:grid-cols-4">
        {STEPS.map((step, index) => (
          <li key={step.title} className="flex gap-5 lg:flex-col lg:gap-4">
            <span
              aria-hidden="true"
              className="w-9 shrink-0 font-heading text-5xl leading-none font-medium text-gold-deep [font-variation-settings:'opsz'_96]"
            >
              {index + 1}
            </span>
            <div className="flex flex-col gap-1.5">
              <h3 className="text-base font-medium">{step.title}</h3>
              <p className="max-w-[32ch] text-sm leading-relaxed text-muted-foreground">
                {step.body}
              </p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
