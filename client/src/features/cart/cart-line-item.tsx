import { useState } from 'react';
import type { JSX } from 'react';
import type { CartLine } from '@ecommerce/shared';
import { Link } from 'react-router';
import { toast } from 'sonner';

import { ApiRequestError } from '@/lib/api-client';
import { formatPrice } from '@/lib/format-price';
import { cn } from '@/lib/utils';

import { QuantityStepper } from './quantity-stepper';

type CartLineItemProps = {
  line: CartLine;
  onQuantityChange: (itemId: string, quantity: number) => Promise<void>;
  onRemove: (itemId: string) => Promise<void>;
  /** Reloads the cart, e.g. when the line no longer exists on the server. */
  onStale: () => Promise<void>;
};

function errorMessage(error: unknown): string {
  return error instanceof ApiRequestError
    ? error.message
    : 'We could not update your cart. Check your connection and try again.';
}

/** One cart line. Controls are disabled while its change is on its way to the server. */
export function CartLineItem({
  line,
  onQuantityChange,
  onRemove,
  onStale,
}: CartLineItemProps): JSX.Element {
  const [pending, setPending] = useState(false);
  const label = `${line.productName}, size ${line.size}`;
  const productHref = `/products/${line.productSlug}`;
  const isUnavailable = line.status === 'unavailable';

  async function apply(change: () => Promise<void>): Promise<void> {
    setPending(true);
    try {
      await change();
    } catch (error) {
      toast.error(errorMessage(error));
      // Removed in another tab, or stock moved: show the server's current cart.
      if (error instanceof ApiRequestError && (error.status === 404 || error.status === 409)) {
        await onStale();
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <li className="flex gap-4 py-6 sm:gap-6" aria-busy={pending || undefined}>
      <Link to={productHref} className="shrink-0" tabIndex={-1} aria-hidden="true">
        <img
          src={line.imageUrl}
          alt=""
          className={cn(
            'aspect-[4/5] w-20 bg-muted object-cover sm:w-24',
            isUnavailable && 'opacity-50 grayscale',
          )}
        />
      </Link>

      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <Link
              to={productHref}
              className="font-heading text-lg leading-snug decoration-gold-deep underline-offset-4 hover:underline"
            >
              {line.productName}
            </Link>
            <p className="mt-0.5 text-sm text-muted-foreground">
              Size {line.size}
              <span className="mx-2 text-border" aria-hidden="true">
                |
              </span>
              <span className="tabular-nums">{formatPrice(line.unitPriceCents)}</span> each
            </p>
          </div>
          <p
            className={cn(
              'shrink-0 text-right tabular-nums',
              isUnavailable && 'text-muted-foreground line-through',
            )}
          >
            {formatPrice(line.lineTotalCents)}
          </p>
        </div>

        {line.status === 'exceeds-stock' && (
          <p role="status" className="text-sm text-gold-deep">
            Only {line.maxQuantity} available in this size.{' '}
            <button
              type="button"
              disabled={pending}
              onClick={() => void apply(() => onQuantityChange(line.id, line.maxQuantity))}
              className="font-medium text-foreground underline underline-offset-4 disabled:opacity-60"
            >
              Change to {line.maxQuantity}
            </button>
          </p>
        )}
        {isUnavailable && (
          <p role="status" className="text-sm text-destructive">
            No longer available. Remove it to place your order.
          </p>
        )}

        <div className="mt-auto flex items-center justify-between gap-4">
          {isUnavailable ? (
            <span />
          ) : (
            <QuantityStepper
              value={line.quantity}
              max={line.maxQuantity}
              disabled={pending}
              label={label}
              onChange={(quantity) => void apply(() => onQuantityChange(line.id, quantity))}
            />
          )}
          <button
            type="button"
            disabled={pending}
            onClick={() => void apply(() => onRemove(line.id))}
            aria-label={`Remove ${label}`}
            className="text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline disabled:opacity-60"
          >
            Remove
          </button>
        </div>
      </div>
    </li>
  );
}
