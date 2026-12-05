import type { JSX } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Link, useNavigate } from 'react-router';
import { toast } from 'sonner';

import { ProductForm } from '@/features/admin-products/product-form';

export function AdminProductNewPage(): JSX.Element {
  const navigate = useNavigate();

  return (
    <div className="flex flex-col gap-6">
      <Link
        to="/admin/products"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft aria-hidden="true" className="size-4" />
        All products
      </Link>
      <header>
        <h1 className="font-heading text-3xl">New product</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Add the details and sizes. Photos come on the next screen.
        </p>
      </header>
      <ProductForm
        mode="create"
        onSaved={(product) => {
          toast.success('Product created. Add its photos next.');
          void navigate(`/admin/products/${product.id}`, { replace: true });
        }}
      />
    </div>
  );
}
