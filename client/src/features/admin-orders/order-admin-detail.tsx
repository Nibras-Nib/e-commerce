import { useState } from 'react';
import type { JSX } from 'react';
import { SUPPORT_NOTE_MAX } from '@ecommerce/shared';
import type { AdminOrderDetail, AdminOrderUpdateInput, OrderStatus } from '@ecommerce/shared';
import { Banknote, Phone } from 'lucide-react';
import { Link } from 'react-router';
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
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { ApiRequestError } from '@/lib/api-client';
import { formatDateTime } from '@/lib/format-date';
import { formatPrice } from '@/lib/format-price';

import { adminPaymentMethodLabels, statusActionLabels } from './order-labels';
import { updateAdminOrder } from './orders-api';
import { AdminOrderStatusBadge, PaymentStatusBadge } from './status-badges';

type OrderAdminDetailProps = {
  order: AdminOrderDetail;
  /** Called with the updated order after a successful change. */
  onUpdated: (order: AdminOrderDetail) => void;
  /** Called when the order changed underneath us (409), to load it again. */
  onStale: () => void;
};

/**
 * The support view of one order: who to call, what they ordered, and only the actions the
 * rules allow right now (sent by the server as `allowedStatuses` and `canMarkPaid`).
 */
export function OrderAdminDetail({
  order,
  onUpdated,
  onStale,
}: OrderAdminDetailProps): JSX.Element {
  const [pending, setPending] = useState<string | null>(null);
  const [note, setNote] = useState(order.supportNote ?? '');
  const noteChanged = note.trim() !== (order.supportNote ?? '');

  async function apply(
    action: string,
    body: AdminOrderUpdateInput,
    success: string,
  ): Promise<void> {
    setPending(action);
    try {
      const updated = await updateAdminOrder(order.orderNumber, body);
      onUpdated(updated);
      toast.success(success);
    } catch (error) {
      const message =
        error instanceof ApiRequestError ? error.message : 'The change could not be saved.';
      toast.error(message);
      if (error instanceof ApiRequestError && error.status === 409) onStale();
    } finally {
      setPending(null);
    }
  }

  const moves = order.allowedStatuses.filter((status) => status !== 'CANCELLED');
  const canCancel = order.allowedStatuses.includes('CANCELLED');
  const needsCash = order.status === 'DELIVERED' && order.paymentStatus === 'PENDING';

  function moveTo(status: OrderStatus): void {
    void apply(status, { status }, `Order #${order.orderNumber} is now ${status.toLowerCase()}.`);
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="flex flex-col gap-8">
        {/* Status and actions */}
        <section aria-labelledby="order-status-heading" className="rounded-lg border p-5">
          <h2 id="order-status-heading" className="sr-only">
            Status
          </h2>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
            <div className="flex items-center gap-2 text-sm">
              <span className="text-muted-foreground">Order</span>
              <AdminOrderStatusBadge status={order.status} />
            </div>
            <div className="flex items-center gap-2 text-sm">
              <span className="text-muted-foreground">Payment</span>
              <PaymentStatusBadge paymentStatus={order.paymentStatus} needsCash={needsCash} />
              {order.paidAt ? (
                <span className="text-xs text-muted-foreground">
                  on {formatDateTime(order.paidAt)}
                </span>
              ) : null}
            </div>
          </div>

          {moves.length > 0 || canCancel || order.canMarkPaid ? (
            <div className="mt-5 flex flex-wrap gap-2 border-t pt-5">
              {moves.map((status) => (
                <Button key={status} disabled={pending !== null} onClick={() => moveTo(status)}>
                  {pending === status ? 'Saving…' : statusActionLabels[status]}
                </Button>
              ))}
              {order.canMarkPaid ? (
                <Button
                  variant="outline"
                  disabled={pending !== null}
                  onClick={() =>
                    void apply(
                      'paid',
                      { paymentStatus: 'PAID' },
                      `Cash recorded for order #${order.orderNumber}.`,
                    )
                  }
                >
                  <Banknote aria-hidden="true" />
                  {pending === 'paid' ? 'Saving…' : 'Mark cash received'}
                </Button>
              ) : null}
              {canCancel ? (
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button
                      variant="ghost"
                      disabled={pending !== null}
                      className="text-destructive hover:text-destructive sm:ml-auto"
                    >
                      {pending === 'CANCELLED' ? 'Cancelling…' : 'Cancel order'}
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Cancel order #{order.orderNumber}?</AlertDialogTitle>
                      <AlertDialogDescription>
                        The {order.items.length === 1 ? 'piece goes' : 'pieces go'} back into stock
                        and the order can&apos;t be reopened. Only cancel after speaking to the
                        customer.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Keep order</AlertDialogCancel>
                      <AlertDialogAction
                        variant="destructive"
                        onClick={() =>
                          void apply(
                            'CANCELLED',
                            { status: 'CANCELLED' },
                            `Order #${order.orderNumber} cancelled. Stock returned.`,
                          )
                        }
                      >
                        Cancel order
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              ) : null}
            </div>
          ) : (
            <p className="mt-4 border-t pt-4 text-sm text-muted-foreground">
              Nothing left to do on this order.
            </p>
          )}
        </section>

        {/* Items */}
        <section aria-labelledby="order-items-heading">
          <h2 id="order-items-heading" className="font-heading text-xl">
            Items
          </h2>
          <ul className="mt-3 divide-y border-y">
            {order.items.map((item, index) => (
              <li key={`${item.productName}-${item.size}-${index}`} className="flex gap-4 py-3">
                <div className="size-14 shrink-0 overflow-hidden rounded-md bg-muted">
                  {item.imageUrl ? (
                    <img src={item.imageUrl} alt="" className="size-full object-cover" />
                  ) : null}
                </div>
                <div className="min-w-0 flex-1 text-sm">
                  <p className="font-medium">
                    {item.productSlug ? (
                      <Link
                        to={`/products/${item.productSlug}`}
                        className="underline-offset-4 hover:underline"
                      >
                        {item.productName}
                      </Link>
                    ) : (
                      item.productName
                    )}
                  </p>
                  <p className="text-muted-foreground">
                    Size {item.size}, {item.quantity} × {formatPrice(item.unitPriceCents)}
                  </p>
                </div>
                <p className="text-sm font-medium tabular-nums">
                  {formatPrice(item.lineTotalCents)}
                </p>
              </li>
            ))}
          </ul>
          <dl className="mt-3 ml-auto grid max-w-xs grid-cols-2 gap-y-1 text-sm">
            <dt className="text-muted-foreground">Subtotal</dt>
            <dd className="text-right tabular-nums">{formatPrice(order.subtotalCents)}</dd>
            <dt className="text-muted-foreground">Delivery</dt>
            <dd className="text-right tabular-nums">
              {order.shippingCents === 0 ? 'Free' : formatPrice(order.shippingCents)}
            </dd>
            <dt className="font-medium">Total</dt>
            <dd className="text-right font-medium tabular-nums">{formatPrice(order.totalCents)}</dd>
          </dl>
        </section>

        {/* Support note */}
        <section aria-labelledby="support-note-heading">
          <h2 id="support-note-heading" className="font-heading text-xl">
            Support note
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            For the team only, e.g. the outcome of the call. Customers never see it.
          </p>
          <form
            className="mt-3 flex flex-col gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              void apply('note', { supportNote: note }, 'Note saved.');
            }}
          >
            <Label htmlFor="support-note" className="sr-only">
              Support note
            </Label>
            <Textarea
              id="support-note"
              value={note}
              maxLength={SUPPORT_NOTE_MAX}
              rows={4}
              onChange={(event) => setNote(event.target.value)}
              placeholder="Called at 14:10, confirmed delivery for Saturday."
            />
            <div>
              <Button
                type="submit"
                variant="outline"
                size="sm"
                disabled={!noteChanged || pending !== null}
              >
                {pending === 'note' ? 'Saving…' : 'Save note'}
              </Button>
            </div>
          </form>
        </section>
      </div>

      {/* Customer and delivery */}
      <aside className="flex flex-col gap-6 text-sm lg:border-l lg:pl-8">
        <section aria-labelledby="customer-heading">
          <h2 id="customer-heading" className="font-heading text-xl">
            Customer
          </h2>
          <p className="mt-3 font-medium">{order.contactName}</p>
          <a
            href={`tel:${order.contactPhone}`}
            className="mt-1 inline-flex items-center gap-1.5 text-velvet tabular-nums underline-offset-4 hover:underline"
          >
            <Phone aria-hidden="true" className="size-3.5" />
            {order.contactPhone}
          </a>
          {order.contactEmail ? (
            <p className="mt-1 break-all text-muted-foreground">{order.contactEmail}</p>
          ) : null}
          <p className="mt-2 text-muted-foreground">
            {order.isGuest
              ? 'Guest order (no account)'
              : `Account: ${order.accountEmail ?? 'unknown'}`}
          </p>
        </section>

        <section aria-labelledby="delivery-heading">
          <h2 id="delivery-heading" className="font-heading text-xl">
            Delivery
          </h2>
          <p className="mt-3 whitespace-pre-line">{order.shippingAddress}</p>
          {order.customerNote ? (
            <div className="mt-3 rounded-md bg-muted px-3 py-2">
              <p className="text-xs text-muted-foreground">Note from the customer</p>
              <p className="mt-0.5 whitespace-pre-line">{order.customerNote}</p>
            </div>
          ) : null}
        </section>

        <section aria-labelledby="payment-heading">
          <h2 id="payment-heading" className="font-heading text-xl">
            Payment
          </h2>
          <p className="mt-3">{adminPaymentMethodLabels[order.paymentMethod]}</p>
          <p className="text-muted-foreground">Placed {formatDateTime(order.createdAt)}</p>
        </section>
      </aside>
    </div>
  );
}
