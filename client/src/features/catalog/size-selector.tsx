import type { JSX, Ref } from 'react';
import type { ProductVariant } from '@ecommerce/shared';

import { cn } from '@/lib/utils';

type SizeSelectorProps = {
  variants: ProductVariant[];
  value: string | null;
  onChange: (variantId: string) => void;
  /** Id of the "Choose a size first" message, when it's showing. */
  errorId?: string;
  /** The first selectable option, so the page can move focus here. */
  firstOptionRef?: Ref<HTMLInputElement>;
};

/**
 * One option per size, as native radio inputs (arrow keys move between them). Availability
 * comes from the API; the client never decides it.
 */
export function SizeSelector({
  variants,
  value,
  onChange,
  errorId,
  firstOptionRef,
}: SizeSelectorProps): JSX.Element {
  const firstAvailableId = variants.find((variant) => variant.inStock)?.id;

  return (
    <fieldset aria-describedby={errorId}>
      <legend className="mb-3 text-sm font-medium">Size</legend>
      <div className="flex flex-wrap gap-2">
        {variants.map((variant) => {
          const isSelected = variant.id === value;
          return (
            <label
              key={variant.id}
              className={cn(
                'relative flex min-w-16 flex-col items-center rounded-full border px-4 py-2 text-sm tabular-nums transition-colors has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/60',
                !variant.inStock &&
                  'cursor-not-allowed border-border text-muted-foreground/60 line-through',
                variant.inStock &&
                  !isSelected &&
                  'cursor-pointer border-border hover:border-foreground/40',
                isSelected && 'border-velvet bg-velvet text-gold-soft',
              )}
            >
              <input
                ref={variant.id === firstAvailableId ? firstOptionRef : undefined}
                type="radio"
                name="size"
                value={variant.id}
                checked={isSelected}
                disabled={!variant.inStock}
                onChange={() => onChange(variant.id)}
                className="sr-only"
              />
              {variant.size}
              {!variant.inStock && <span className="sr-only"> (sold out)</span>}
            </label>
          );
        })}
      </div>
      <ul className="mt-2 flex flex-col gap-0.5 text-xs text-gold-deep">
        {variants
          .filter((variant) => variant.onlyLeft !== undefined)
          .map((variant) => (
            <li key={variant.id}>
              {variants.length > 1
                ? `Size ${variant.size}: only ${variant.onlyLeft} left`
                : `Only ${variant.onlyLeft} left`}
            </li>
          ))}
      </ul>
    </fieldset>
  );
}
