import { useRef, useState } from 'react';
import type { JSX } from 'react';
import type { ProductDetail } from '@ecommerce/shared';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { formatPrice } from '@/lib/format-price';

import { SizeSelector } from './size-selector';

type ProductPurchaseProps = {
  product: ProductDetail;
};

const SIZE_ERROR_ID = 'size-error';

/** Price, size choice and Add to cart. A single available size is chosen for the shopper. */
export function ProductPurchase({ product }: ProductPurchaseProps): JSX.Element {
  const { variants } = product;
  const onlyVariant = variants.length === 1 && variants[0]?.inStock ? variants[0] : undefined;
  const [selectedId, setSelectedId] = useState<string | null>(onlyVariant?.id ?? null);
  const [showSizeError, setShowSizeError] = useState(false);
  const firstOptionRef = useRef<HTMLInputElement>(null);

  const selected = variants.find((variant) => variant.id === selectedId);
  const isSoldOut = variants.length > 0 && variants.every((variant) => !variant.inStock);
  const priceCents = selected?.priceCents ?? product.priceCents;

  function handleSelect(variantId: string): void {
    setSelectedId(variantId);
    setShowSizeError(false);
  }

  function handleAddToCart(): void {
    if (!selected) {
      setShowSizeError(true);
      firstOptionRef.current?.focus();
      return;
    }
    // Placeholder until the cart feature: nothing is saved yet.
    toast.success(`Added to your bag: ${product.name}, size ${selected.size}`);
  }

  return (
    <div className="flex flex-col gap-7">
      <p className="text-xl tabular-nums">{formatPrice(priceCents)}</p>

      {variants.length > 0 && (
        <SizeSelector
          variants={variants}
          value={selectedId}
          onChange={handleSelect}
          errorId={showSizeError ? SIZE_ERROR_ID : undefined}
          firstOptionRef={firstOptionRef}
        />
      )}

      <div className="flex flex-col gap-2">
        {showSizeError && (
          <p id={SIZE_ERROR_ID} role="alert" className="text-sm text-destructive">
            Choose a size first.
          </p>
        )}
        <Button
          type="button"
          size="lg"
          disabled={isSoldOut}
          onClick={handleAddToCart}
          className="h-12 rounded-full text-base"
        >
          {isSoldOut ? 'Sold out' : 'Add to cart'}
        </Button>
      </div>
    </div>
  );
}
