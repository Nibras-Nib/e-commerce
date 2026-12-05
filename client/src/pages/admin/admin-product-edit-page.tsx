import { useState } from 'react';
import type { JSX } from 'react';
import { adminProductParamsSchema } from '@ecommerce/shared';
import type { AdminProductDetail } from '@ecommerce/shared';
import { ArrowLeft, ExternalLink } from 'lucide-react';
import { Link, useParams } from 'react-router';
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
import { Skeleton } from '@/components/ui/skeleton';
import { MediaManager } from '@/features/admin-products/media-manager';
import { ProductForm } from '@/features/admin-products/product-form';
import { archiveProduct, updateProduct } from '@/features/admin-products/products-api';
import { useAdminProduct } from '@/features/admin-products/use-admin-products';
import { VariantEditor } from '@/features/admin-products/variant-editor';
import { ApiRequestError } from '@/lib/api-client';

function BackLink(): JSX.Element {
  return (
    <Link
      to="/admin/products"
      className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
    >
      <ArrowLeft aria-hidden="true" className="size-4" />
      All products
    </Link>
  );
}

type SectionProps = { id: string; title: string; description: string; children: JSX.Element };

function Section({ id, title, description, children }: SectionProps): JSX.Element {
  return (
    <section aria-labelledby={id} className="grid gap-5 border-t pt-8 lg:grid-cols-[14rem_1fr]">
      <div>
        <h2 id={id} className="font-heading text-xl">
          {title}
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">{description}</p>
      </div>
      {children}
    </section>
  );
}

type VisibilityProps = { product: AdminProductDetail; onChanged: (p: AdminProductDetail) => void };

/** Hide ("archive") or show the product. Archiving never deletes it, so past orders keep it. */
function VisibilityControl({ product, onChanged }: VisibilityProps): JSX.Element {
  const [saving, setSaving] = useState(false);

  async function run(action: () => Promise<AdminProductDetail>, success: string): Promise<void> {
    setSaving(true);
    try {
      onChanged(await action());
      toast.success(success);
    } catch (error) {
      toast.error(
        error instanceof ApiRequestError ? error.message : 'The change could not be saved.',
      );
    } finally {
      setSaving(false);
    }
  }

  if (!product.isActive) {
    return (
      <Button
        disabled={saving}
        onClick={() =>
          void run(
            () => updateProduct(product.id, { isActive: true }),
            'The product is in the store.',
          )
        }
      >
        {saving ? 'Saving…' : 'Show in store'}
      </Button>
    );
  }

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="outline" disabled={saving}>
          {saving ? 'Saving…' : 'Hide from store'}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Hide {product.name}?</AlertDialogTitle>
          <AlertDialogDescription>
            It leaves the catalog and can&apos;t be bought. Nothing is deleted: past orders keep it,
            and you can show it again any time.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep in store</AlertDialogCancel>
          <AlertDialogAction
            onClick={() => void run(() => archiveProduct(product.id), 'The product is hidden.')}
          >
            Hide product
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function ProductEditor({ id }: { id: string }): JSX.Element {
  const product = useAdminProduct(id);

  if (product.status === 'loading') {
    return (
      <div aria-busy="true" className="flex flex-col gap-4">
        <Skeleton className="h-9 w-72" />
        <Skeleton className="h-64 w-full" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  if (product.status === 'error') {
    const missing = product.error.status === 404;
    return (
      <div role="alert" className="rounded-lg border p-6 text-sm">
        <p>{missing ? "This product doesn't exist." : product.error.message}</p>
        {missing ? null : (
          <Button variant="outline" size="sm" className="mt-3" onClick={product.reload}>
            Try again
          </Button>
        )}
      </div>
    );
  }

  const data = product.data;
  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-heading text-3xl">{data.name}</h1>
          <p className="mt-1 flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
            <span
              className={
                data.isActive
                  ? 'rounded-full border border-velvet/40 px-2 py-0.5 text-xs text-velvet'
                  : 'rounded-full border px-2 py-0.5 text-xs'
              }
            >
              {data.isActive ? 'In store' : 'Hidden'}
            </span>
            <span>{data.category.name}</span>
            {data.isActive ? (
              <Link
                to={`/products/${data.slug}`}
                target="_blank"
                className="inline-flex items-center gap-1 underline-offset-4 hover:underline"
              >
                View in store
                <ExternalLink aria-hidden="true" className="size-3.5" />
              </Link>
            ) : null}
          </p>
        </div>
        <VisibilityControl product={data} onChanged={product.replace} />
      </header>

      <Section
        id="photos-heading"
        title="Photos"
        description="Uploaded to Cloudinary. The first photo appears on product cards."
      >
        <MediaManager product={data} onChanged={product.replace} onStale={product.reload} />
      </Section>

      <Section
        id="sizes-heading"
        title="Sizes and stock"
        description="Stock is exact. If a sale changes it while you edit, you'll see the new number."
      >
        <VariantEditor product={data} onChanged={product.replace} onStale={product.reload} />
      </Section>

      <div className="border-t pt-8">
        <ProductForm
          key={data.id}
          mode="edit"
          product={data}
          onSaved={(saved) => {
            product.replace(saved);
            toast.success('Details saved.');
          }}
        />
      </div>
    </div>
  );
}

export function AdminProductEditPage(): JSX.Element {
  const parsed = adminProductParamsSchema.safeParse(useParams());

  return (
    <div className="flex flex-col gap-6">
      <BackLink />
      {parsed.success ? (
        <ProductEditor id={parsed.data.id} />
      ) : (
        <p role="alert" className="text-sm">
          That isn&apos;t a valid product link.
        </p>
      )}
    </div>
  );
}
