import { useState } from 'react';
import type { JSX } from 'react';
import { adminProductCreateBodySchema } from '@ecommerce/shared';
import type { AdminProductDetail } from '@ecommerce/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { Plus, Trash2 } from 'lucide-react';
import { Controller, useFieldArray, useForm } from 'react-hook-form';
import type { FieldPath, UseFormSetError } from 'react-hook-form';
import { z } from 'zod';

import { describedBy } from '@/components/admin/described-by';
import { FormField } from '@/components/admin/form-field';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { ApiRequestError } from '@/lib/api-client';

import {
  centsToTaka,
  optionalTakaField,
  optionalTakaToCents,
  stockField,
  takaField,
  takaToCents,
} from './money';
import { createProduct, updateProduct } from './products-api';
import { useCategoryOptions } from './use-admin-products';

const { name, slug, description, categoryId } = adminProductCreateBodySchema.shape;

const variantRowSchema = z.object({
  size: z.string().trim().min(1, 'Enter a size').max(40, 'Use a shorter size'),
  sku: z
    .string()
    .trim()
    .min(1, 'Enter a SKU')
    .max(64, 'Use a shorter SKU')
    .regex(/^[A-Za-z0-9-]+$/, 'Use letters, numbers and hyphens'),
  stock: stockField,
  priceOverride: optionalTakaField,
});

const baseSchema = z.object({
  name,
  slug,
  description,
  categoryId,
  price: takaField,
  isActive: z.boolean(),
});

/** New product: details plus at least one size. Prices are typed in taka. */
const createSchema = baseSchema.extend({
  variants: z.array(variantRowSchema).min(1, 'Add at least one size'),
});
/** Existing product: details only; sizes and visibility have their own controls. */
const editSchema = baseSchema.extend({ variants: z.array(variantRowSchema).max(0) });

type ProductFormInput = z.input<typeof createSchema>;
type ProductFormValues = z.output<typeof createSchema>;

/** "Gold Ring No. 7" → "gold-ring-no-7". */
function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
}

/** The API's field names (cents) mapped to this form's fields (taka). */
function toFormPath(path: string): FieldPath<ProductFormInput> | null {
  if (path === 'priceCents') return 'price';
  if (path === 'name' || path === 'slug' || path === 'description' || path === 'categoryId') {
    return path;
  }
  const match = /^variants\.(\d+)\.(size|sku|stock|priceOverrideCents)$/.exec(path);
  if (!match) return null;
  const index = Number(match[1]);
  switch (match[2]) {
    case 'size':
      return `variants.${index}.size`;
    case 'sku':
      return `variants.${index}.sku`;
    case 'stock':
      return `variants.${index}.stock`;
    default:
      return `variants.${index}.priceOverride`;
  }
}

function applyServerErrors(error: unknown, setError: UseFormSetError<ProductFormInput>): void {
  if (!(error instanceof ApiRequestError)) {
    setError('root.server', { message: 'Something went wrong. Please try again.' });
    return;
  }
  let unmatched = error.details.length === 0;
  for (const detail of error.details) {
    const path = toFormPath(detail.path);
    if (path) setError(path, { message: detail.message });
    else unmatched = true;
  }
  if (unmatched) setError('root.server', { message: error.message });
}

const EMPTY_VARIANT = { size: '', sku: '', stock: '0', priceOverride: '' };

type ProductFormProps =
  | { mode: 'create'; onSaved: (product: AdminProductDetail) => void }
  | { mode: 'edit'; product: AdminProductDetail; onSaved: (product: AdminProductDetail) => void };

/**
 * Create or edit a product's details. On create it also takes the sizes and whether the product
 * is visible (hidden by default, so it can get photos first); on edit those live elsewhere.
 */
export function ProductForm(props: ProductFormProps): JSX.Element {
  const editing = props.mode === 'edit' ? props.product : null;
  const categories = useCategoryOptions();
  // A new product's slug follows its name until the admin edits the slug; an existing one never
  // changes on its own, because that would break links to it.
  const [slugTouched, setSlugTouched] = useState(editing !== null);

  const {
    register,
    control,
    handleSubmit,
    setError,
    setValue,
    reset,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<ProductFormInput, unknown, ProductFormValues>({
    resolver: zodResolver(editing ? editSchema : createSchema),
    defaultValues: editing
      ? {
          name: editing.name,
          slug: editing.slug,
          description: editing.description,
          categoryId: editing.category.id,
          price: centsToTaka(editing.priceCents),
          isActive: editing.isActive,
          variants: [],
        }
      : {
          name: '',
          slug: '',
          description: '',
          categoryId: '',
          price: '',
          isActive: false,
          variants: [{ ...EMPTY_VARIANT }],
        },
  });
  const { fields, append, remove } = useFieldArray({ control, name: 'variants' });

  async function onSubmit(values: ProductFormValues): Promise<void> {
    const details = {
      name: values.name,
      slug: values.slug,
      description: values.description,
      categoryId: values.categoryId,
      priceCents: takaToCents(values.price),
    };
    try {
      if (editing) {
        const saved = await updateProduct(editing.id, details);
        reset({ ...values, slug: saved.slug, variants: [] });
        props.onSaved(saved);
        return;
      }
      const created = await createProduct({
        ...details,
        isActive: values.isActive,
        variants: values.variants.map((variant) => ({
          size: variant.size,
          sku: variant.sku,
          stock: Number(variant.stock),
          priceOverrideCents: optionalTakaToCents(variant.priceOverride),
        })),
      });
      props.onSaved(created);
    } catch (error) {
      applyServerErrors(error, setError);
    }
  }

  const nameField = register('name', {
    onChange: (event: { target: { value: string } }) => {
      if (!slugTouched) setValue('slug', slugify(event.target.value));
    },
  });

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-8">
      {errors.root?.server?.message ? (
        <p
          role="alert"
          className="rounded-md border border-destructive/40 px-4 py-3 text-sm text-destructive"
        >
          {errors.root.server.message}
        </p>
      ) : null}

      <section aria-labelledby="details-heading" className="grid gap-5 lg:grid-cols-[14rem_1fr]">
        <div>
          <h2 id="details-heading" className="font-heading text-xl">
            Details
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            What customers see on the product page and in the catalog.
          </p>
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <FormField id="name" label="Name" error={errors.name?.message} className="sm:col-span-2">
            <Input
              id="name"
              aria-invalid={errors.name ? true : undefined}
              aria-describedby={describedBy('name', undefined, errors.name?.message)}
              {...nameField}
            />
          </FormField>
          <FormField
            id="slug"
            label="URL slug"
            hint="Used in the product's link: /products/your-slug"
            error={errors.slug?.message}
          >
            <Input
              id="slug"
              aria-invalid={errors.slug ? true : undefined}
              aria-describedby={describedBy(
                'slug',
                "Used in the product's link: /products/your-slug",
                errors.slug?.message,
              )}
              {...register('slug', { onChange: () => setSlugTouched(true) })}
            />
          </FormField>
          <FormField id="categoryId" label="Category" error={errors.categoryId?.message}>
            <Controller
              control={control}
              name="categoryId"
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger
                    id="categoryId"
                    className="w-full"
                    aria-invalid={errors.categoryId ? true : undefined}
                    aria-describedby={describedBy(
                      'categoryId',
                      undefined,
                      errors.categoryId?.message,
                    )}
                  >
                    <SelectValue
                      placeholder={
                        categories.status === 'loading' ? 'Loading…' : 'Choose a category'
                      }
                    />
                  </SelectTrigger>
                  <SelectContent>
                    {categories.status === 'success'
                      ? categories.data.map((category) => (
                          <SelectItem key={category.id} value={category.id}>
                            {category.isActive ? category.name : `${category.name} (hidden)`}
                          </SelectItem>
                        ))
                      : null}
                  </SelectContent>
                </Select>
              )}
            />
          </FormField>
          <FormField
            id="price"
            label="Price (৳)"
            hint="The base price. A size can override it."
            error={errors.price?.message}
          >
            <Input
              id="price"
              inputMode="decimal"
              aria-invalid={errors.price ? true : undefined}
              aria-describedby={describedBy(
                'price',
                'The base price. A size can override it.',
                errors.price?.message,
              )}
              {...register('price')}
            />
          </FormField>
          {editing ? null : (
            <div className="flex items-center gap-3 self-end pb-2">
              <Controller
                control={control}
                name="isActive"
                render={({ field }) => (
                  <Switch id="isActive" checked={field.value} onCheckedChange={field.onChange} />
                )}
              />
              <label htmlFor="isActive" className="text-sm">
                Visible in the store
                <span className="block text-xs text-muted-foreground">
                  Leave off until it has photos.
                </span>
              </label>
            </div>
          )}
          <FormField
            id="description"
            label="Description"
            error={errors.description?.message}
            className="sm:col-span-2"
          >
            <Textarea
              id="description"
              rows={5}
              aria-invalid={errors.description ? true : undefined}
              aria-describedby={describedBy('description', undefined, errors.description?.message)}
              {...register('description')}
            />
          </FormField>
        </div>
      </section>

      {editing ? null : (
        <section aria-labelledby="sizes-heading" className="grid gap-5 lg:grid-cols-[14rem_1fr]">
          <div>
            <h2 id="sizes-heading" className="font-heading text-xl">
              Sizes
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Each size has its own SKU and stock. Leave its price blank to use the base price.
            </p>
          </div>
          <div className="flex flex-col gap-3">
            {fields.map((field, index) => {
              const rowErrors = errors.variants?.[index];
              return (
                <fieldset
                  key={field.id}
                  className="grid gap-3 rounded-lg border p-4 sm:grid-cols-[1fr_1fr_6rem_8rem_auto] sm:items-start"
                >
                  <legend className="sr-only">Size {index + 1}</legend>
                  <FormField
                    id={`variants.${index}.size`}
                    label="Size"
                    error={rowErrors?.size?.message}
                  >
                    <Input
                      id={`variants.${index}.size`}
                      placeholder="7 or 45 cm"
                      aria-invalid={rowErrors?.size ? true : undefined}
                      {...register(`variants.${index}.size`)}
                    />
                  </FormField>
                  <FormField
                    id={`variants.${index}.sku`}
                    label="SKU"
                    error={rowErrors?.sku?.message}
                  >
                    <Input
                      id={`variants.${index}.sku`}
                      className="uppercase"
                      aria-invalid={rowErrors?.sku ? true : undefined}
                      {...register(`variants.${index}.sku`)}
                    />
                  </FormField>
                  <FormField
                    id={`variants.${index}.stock`}
                    label="Stock"
                    error={rowErrors?.stock?.message}
                  >
                    <Input
                      id={`variants.${index}.stock`}
                      inputMode="numeric"
                      aria-invalid={rowErrors?.stock ? true : undefined}
                      {...register(`variants.${index}.stock`)}
                    />
                  </FormField>
                  <FormField
                    id={`variants.${index}.priceOverride`}
                    label="Price (৳)"
                    error={rowErrors?.priceOverride?.message}
                  >
                    <Input
                      id={`variants.${index}.priceOverride`}
                      inputMode="decimal"
                      placeholder="Base price"
                      aria-invalid={rowErrors?.priceOverride ? true : undefined}
                      {...register(`variants.${index}.priceOverride`)}
                    />
                  </FormField>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="sm:mt-6"
                    disabled={fields.length === 1}
                    onClick={() => remove(index)}
                    aria-label={`Remove size ${index + 1}`}
                  >
                    <Trash2 aria-hidden="true" />
                  </Button>
                </fieldset>
              );
            })}
            {(errors.variants?.root?.message ?? errors.variants?.message) ? (
              <p className="text-xs text-destructive">
                {errors.variants.root?.message ?? errors.variants.message}
              </p>
            ) : null}
            <div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => append({ ...EMPTY_VARIANT })}
              >
                <Plus aria-hidden="true" />
                Add a size
              </Button>
            </div>
          </div>
        </section>
      )}

      <div className="flex justify-end gap-2 border-t pt-5">
        <Button type="submit" disabled={isSubmitting || (editing !== null && !isDirty)}>
          {isSubmitting ? 'Saving…' : editing ? 'Save details' : 'Create product'}
        </Button>
      </div>
    </form>
  );
}
