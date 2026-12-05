import type { JSX } from 'react';
import type { AdminProductSummary } from '@ecommerce/shared';
import { Link, useNavigate } from 'react-router';

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { formatOrderDate } from '@/lib/format-date';
import { formatPrice } from '@/lib/format-price';
import { cn } from '@/lib/utils';

type ProductsTableProps = { products: AdminProductSummary[] };

/** All products, archived included, with exact stock. The name links to the editor. */
export function ProductsTable({ products }: ProductsTableProps): JSX.Element {
  const navigate = useNavigate();

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="w-14">
            <span className="sr-only">Photo</span>
          </TableHead>
          <TableHead>Product</TableHead>
          <TableHead>Category</TableHead>
          <TableHead className="text-right">Price</TableHead>
          <TableHead className="text-right">Sizes</TableHead>
          <TableHead className="text-right">In stock</TableHead>
          <TableHead>Status</TableHead>
          <TableHead>Updated</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {products.map((product) => {
          const href = `/admin/products/${product.id}`;
          return (
            <TableRow
              key={product.id}
              onClick={() => void navigate(href)}
              className={cn('cursor-pointer', !product.isActive && 'text-muted-foreground')}
            >
              <TableCell>
                <div className="size-10 overflow-hidden rounded-md bg-muted">
                  {product.imageUrl ? (
                    <img
                      src={product.imageUrl}
                      alt=""
                      className="size-full object-cover"
                      loading="lazy"
                    />
                  ) : null}
                </div>
              </TableCell>
              <TableCell>
                <Link
                  to={href}
                  onClick={(event) => event.stopPropagation()}
                  className="font-medium text-foreground underline-offset-4 hover:underline"
                >
                  {product.name}
                </Link>
                <p className="text-xs text-muted-foreground">{product.slug}</p>
              </TableCell>
              <TableCell>{product.category.name}</TableCell>
              <TableCell className="text-right tabular-nums">
                {formatPrice(product.priceCents)}
              </TableCell>
              <TableCell className="text-right tabular-nums">{product.sizeCount}</TableCell>
              <TableCell
                className={cn(
                  'text-right tabular-nums',
                  product.isActive && product.totalStock === 0 && 'font-medium text-destructive',
                )}
              >
                {product.totalStock}
              </TableCell>
              <TableCell>
                <span
                  className={cn(
                    'inline-flex rounded-full border px-2 py-0.5 text-xs',
                    product.isActive
                      ? 'border-velvet/40 text-velvet'
                      : 'border-border text-muted-foreground',
                  )}
                >
                  {product.isActive ? 'In store' : 'Hidden'}
                </span>
              </TableCell>
              <TableCell className="whitespace-nowrap tabular-nums">
                {formatOrderDate(product.updatedAt)}
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
