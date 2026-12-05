import { useState } from 'react';
import type { FormEvent, JSX } from 'react';
import type { AdminProductDetail, AdminVariant, AdminVariantUpdateInput } from '@ecommerce/shared';
import { Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ApiRequestError } from '@/lib/api-client';
import { formatPrice } from '@/lib/format-price';
import { cn } from '@/lib/utils';

import { centsToTaka, optionalTakaField, optionalTakaToCents, stockField } from './money';
import { addVariant, removeVariant, updateVariant } from './products-api';

type Draft = { size: string; sku: string; stock: string; priceOverride: string };

function toDraft(variant: AdminVariant): Draft {
  return {
    size: variant.size,
    sku: variant.sku,
    stock: String(variant.stock),
    priceOverride:
      variant.priceOverrideCents === null ? '' : centsToTaka(variant.priceOverrideCents),
  };
}

/** Field problems found before sending, keyed by field. */
function checkDraft(draft: Draft): Partial<Record<keyof Draft, string>> {
  const problems: Partial<Record<keyof Draft, string>> = {};
  if (draft.size.trim() === '') problems.size = 'Enter a size';
  if (!/^[A-Za-z0-9-]+$/.test(draft.sku.trim())) problems.sku = 'Letters, numbers, hyphens';
  const stock = stockField.safeParse(draft.stock);
  if (!stock.success) problems.stock = stock.error.issues[0]?.message;
  const price = optionalTakaField.safeParse(draft.priceOverride);
  if (!price.success) problems.priceOverride = price.error.issues[0]?.message;
  return problems;
}

function errorMessage(error: unknown): string {
  return error instanceof ApiRequestError ? error.message : 'The change could not be saved.';
}

type VariantEditorProps = {
  product: AdminProductDetail;
  onChanged: (product: AdminProductDetail) => void;
  /** Reload the product, e.g. when stock changed underneath the form. */
  onStale: () => void;
};

type RowProps = VariantEditorProps & { variant: AdminVariant; canRemove: boolean };

/**
 * One size, edited in place. A stock change sends the number the admin started from, so a sale
 * made meanwhile isn't overwritten: the server answers STOCK_CHANGED and the row reloads.
 */
function VariantRow({ product, variant, canRemove, onChanged, onStale }: RowProps): JSX.Element {
  const original = toDraft(variant);
  const [draft, setDraft] = useState<Draft>(original);
  const [problems, setProblems] = useState<Partial<Record<keyof Draft, string>>>({});
  const [saving, setSaving] = useState(false);

  const dirty = (Object.keys(draft) as (keyof Draft)[]).some(
    (field) => draft[field].trim() !== original[field],
  );

  async function save(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const found = checkDraft(draft);
    setProblems(found);
    if (Object.keys(found).length > 0) return;

    const body: AdminVariantUpdateInput = {};
    if (draft.size.trim() !== original.size) body.size = draft.size;
    if (draft.sku.trim().toUpperCase() !== original.sku) body.sku = draft.sku;
    if (draft.priceOverride.trim() !== original.priceOverride) {
      body.priceOverrideCents = optionalTakaToCents(draft.priceOverride);
    }
    if (draft.stock.trim() !== original.stock) {
      body.stock = Number(draft.stock);
      body.expectedStock = variant.stock;
    }

    setSaving(true);
    try {
      onChanged(await updateVariant(product.id, variant.id, body));
      toast.success(`Size ${draft.size.trim()} saved.`);
    } catch (error) {
      if (error instanceof ApiRequestError && error.details.length > 0) {
        setProblems(
          Object.fromEntries(error.details.map((detail) => [detail.path, detail.message])),
        );
      }
      toast.error(errorMessage(error));
      if (error instanceof ApiRequestError && error.code === 'STOCK_CHANGED') onStale();
    } finally {
      setSaving(false);
    }
  }

  async function remove(): Promise<void> {
    try {
      onChanged(await removeVariant(product.id, variant.id));
      toast.success(`Size ${variant.size} removed.`);
    } catch (error) {
      toast.error(errorMessage(error));
    }
  }

  const id = (field: keyof Draft): string => `variant-${variant.id}-${field}`;

  return (
    <form
      onSubmit={(event) => void save(event)}
      className="grid grid-cols-2 gap-2 border-b py-3 last:border-b-0 sm:grid-cols-[1fr_1fr_6rem_8rem_auto] sm:items-start"
    >
      {(
        [
          ['size', 'Size', 'text'],
          ['sku', 'SKU', 'text'],
          ['stock', 'Stock', 'numeric'],
          ['priceOverride', 'Price (৳)', 'decimal'],
        ] as const
      ).map(([field, label, mode]) => (
        <div key={field} className="flex flex-col gap-1">
          <label htmlFor={id(field)} className="text-xs text-muted-foreground sm:sr-only">
            {label}
          </label>
          <Input
            id={id(field)}
            inputMode={mode}
            value={draft[field]}
            placeholder={field === 'priceOverride' ? formatPrice(product.priceCents) : undefined}
            aria-invalid={problems[field] ? true : undefined}
            aria-describedby={problems[field] ? `${id(field)}-error` : undefined}
            className={cn(
              'h-9',
              field === 'sku' && 'uppercase',
              field === 'stock' && 'tabular-nums',
            )}
            onChange={(event) => setDraft({ ...draft, [field]: event.target.value })}
          />
          {problems[field] ? (
            <p id={`${id(field)}-error`} className="text-xs text-destructive">
              {problems[field]}
            </p>
          ) : null}
        </div>
      ))}
      <div className="col-span-2 flex gap-1 sm:col-span-1">
        <Button
          type="submit"
          size="sm"
          variant={dirty ? 'default' : 'outline'}
          disabled={!dirty || saving}
        >
          {saving ? 'Saving…' : 'Save'}
        </Button>
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button
              type="button"
              size="icon-sm"
              variant="ghost"
              disabled={!canRemove}
              aria-label={`Remove size ${variant.size}`}
              title={canRemove ? undefined : 'A product needs at least one size'}
            >
              <Trash2 aria-hidden="true" />
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Remove size {variant.size}?</AlertDialogTitle>
              <AlertDialogDescription>
                It disappears from the store and from shoppers&apos; carts. Past orders keep it.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Keep size</AlertDialogCancel>
              <AlertDialogAction variant="destructive" onClick={() => void remove()}>
                Remove size
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </form>
  );
}

const EMPTY: Draft = { size: '', sku: '', stock: '0', priceOverride: '' };

function AddVariantRow({ product, onChanged }: VariantEditorProps): JSX.Element {
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [problems, setProblems] = useState<Partial<Record<keyof Draft, string>>>({});
  const [saving, setSaving] = useState(false);

  async function add(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const found = checkDraft(draft);
    setProblems(found);
    if (Object.keys(found).length > 0) return;

    setSaving(true);
    try {
      onChanged(
        await addVariant(product.id, {
          size: draft.size,
          sku: draft.sku,
          stock: Number(draft.stock),
          priceOverrideCents: optionalTakaToCents(draft.priceOverride),
        }),
      );
      setDraft(EMPTY);
      toast.success(`Size ${draft.size.trim()} added.`);
    } catch (error) {
      if (error instanceof ApiRequestError && error.details.length > 0) {
        setProblems(
          Object.fromEntries(error.details.map((detail) => [detail.path, detail.message])),
        );
      }
      toast.error(errorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      onSubmit={(event) => void add(event)}
      aria-label="Add a size"
      className="grid grid-cols-2 gap-2 pt-4 sm:grid-cols-[1fr_1fr_6rem_8rem_auto] sm:items-start"
    >
      {(
        [
          ['size', 'New size', 'text', '7 or 45 cm'],
          ['sku', 'SKU', 'text', ''],
          ['stock', 'Stock', 'numeric', ''],
          ['priceOverride', 'Price (৳)', 'decimal', 'Base price'],
        ] as const
      ).map(([field, label, mode, placeholder]) => (
        <div key={field} className="flex flex-col gap-1">
          <label htmlFor={`new-variant-${field}`} className="text-xs text-muted-foreground">
            {label}
          </label>
          <Input
            id={`new-variant-${field}`}
            inputMode={mode}
            value={draft[field]}
            placeholder={placeholder || undefined}
            aria-invalid={problems[field] ? true : undefined}
            className={cn('h-9', field === 'sku' && 'uppercase')}
            onChange={(event) => setDraft({ ...draft, [field]: event.target.value })}
          />
          {problems[field] ? <p className="text-xs text-destructive">{problems[field]}</p> : null}
        </div>
      ))}
      <div className="col-span-2 sm:col-span-1 sm:mt-5">
        <Button type="submit" size="sm" variant="outline" disabled={saving}>
          <Plus aria-hidden="true" />
          {saving ? 'Adding…' : 'Add'}
        </Button>
      </div>
    </form>
  );
}

/** Every size of the product with its SKU, exact stock and optional price. */
export function VariantEditor(props: VariantEditorProps): JSX.Element {
  const { product } = props;
  return (
    <div>
      <div
        aria-hidden="true"
        className="hidden grid-cols-[1fr_1fr_6rem_8rem_auto] gap-2 border-b pb-2 text-xs text-muted-foreground sm:grid"
      >
        <span>Size</span>
        <span>SKU</span>
        <span>Stock</span>
        <span>Price (৳)</span>
        <span className="w-24" />
      </div>
      {product.variants.map((variant) => (
        <VariantRow
          // A new key after each save resets the row's draft to the saved values.
          key={`${variant.id}-${variant.stock}-${variant.size}-${variant.sku}-${variant.priceOverrideCents ?? ''}`}
          {...props}
          variant={variant}
          canRemove={product.variants.length > 1}
        />
      ))}
      <AddVariantRow {...props} />
    </div>
  );
}
