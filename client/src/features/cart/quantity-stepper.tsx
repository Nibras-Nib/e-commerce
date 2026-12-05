import type { JSX } from 'react';
import { Minus, Plus } from 'lucide-react';

import { cn } from '@/lib/utils';

type QuantityStepperProps = {
  value: number;
  max: number;
  onChange: (quantity: number) => void;
  disabled?: boolean;
  /** Names the product, e.g. "Gold Ring No. 07, size 7", for the button labels. */
  label: string;
};

const STEP_BUTTON =
  'grid size-9 place-items-center rounded-full text-foreground transition-colors hover:bg-foreground/5 focus-visible:ring-3 focus-visible:ring-ring/60 focus-visible:outline-none disabled:cursor-not-allowed disabled:text-muted-foreground/50 disabled:hover:bg-transparent';

/** − value +. The server confirms each change; `+` stops at min(stock, 10), `−` at 1. */
export function QuantityStepper({
  value,
  max,
  onChange,
  disabled = false,
  label,
}: QuantityStepperProps): JSX.Element {
  return (
    <div
      role="group"
      aria-label={`Quantity of ${label}`}
      className={cn(
        'inline-flex items-center rounded-full border border-border bg-card',
        disabled && 'opacity-70',
      )}
    >
      <button
        type="button"
        className={STEP_BUTTON}
        onClick={() => onChange(value - 1)}
        disabled={disabled || value <= 1}
        aria-label={`Decrease quantity of ${label}`}
      >
        <Minus className="size-3.5" />
      </button>
      <output aria-live="polite" className="w-7 text-center text-sm tabular-nums">
        {value}
      </output>
      <button
        type="button"
        className={STEP_BUTTON}
        onClick={() => onChange(value + 1)}
        disabled={disabled || value >= max}
        aria-label={`Increase quantity of ${label}`}
      >
        <Plus className="size-3.5" />
      </button>
    </div>
  );
}
