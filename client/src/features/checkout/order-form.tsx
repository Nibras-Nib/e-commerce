import { placeOrderBodySchema } from '@ecommerce/shared';
import type { PlacedOrder, PlaceOrderBody, PlaceOrderInput } from '@ecommerce/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import type { JSX } from 'react';
import { useForm } from 'react-hook-form';
import type { UseFormSetError } from 'react-hook-form';

import { Button } from '@/components/ui/button';
import { ApiRequestError } from '@/lib/api-client';

import { placeOrder } from './order-api';
import { OrderField } from './order-field';

const FIELDS = ['name', 'phone', 'email', 'address', 'note'] as const;
type FieldName = (typeof FIELDS)[number];

function isField(path: string): path is FieldName {
  return FIELDS.some((field) => field === path);
}

type OrderFormProps = {
  /** Prefilled for signed-in customers. */
  defaultName?: string;
  defaultEmail?: string;
  /** False while the cart is empty or has a line that needs fixing. */
  canSubmit: boolean;
  onPlaced: (order: PlacedOrder) => void | Promise<void>;
};

/** Field errors go next to their fields; anything else (out of stock, rate limited) on top. */
function applyServerErrors(error: unknown, setError: UseFormSetError<PlaceOrderInput>): void {
  if (!(error instanceof ApiRequestError)) {
    setError('root.server', { message: 'Something went wrong. Please try again.' });
    return;
  }
  if (error.code === 'VALIDATION_ERROR' && error.details.length > 0) {
    let unmatched = false;
    for (const detail of error.details) {
      if (isField(detail.path)) setError(detail.path, { message: detail.message });
      else unmatched = true;
    }
    if (unmatched) setError('root.server', { message: error.message });
    return;
  }
  setError('root.server', { message: error.message });
}

/** The cash-on-delivery order form on the cart page. The server recomputes every total. */
export function OrderForm({
  defaultName = '',
  defaultEmail = '',
  canSubmit,
  onPlaced,
}: OrderFormProps): JSX.Element {
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<PlaceOrderInput, unknown, PlaceOrderBody>({
    resolver: zodResolver(placeOrderBodySchema),
    defaultValues: { name: defaultName, phone: '', email: defaultEmail, address: '', note: '' },
  });

  async function onSubmit(values: PlaceOrderBody): Promise<void> {
    try {
      const order = await placeOrder(values);
      await onPlaced(order);
    } catch (error) {
      applyServerErrors(error, setError);
    }
  }

  return (
    <section aria-labelledby="order-form-heading">
      <h2 id="order-form-heading" className="font-heading text-2xl font-medium">
        Delivery details
      </h2>
      <form noValidate onSubmit={handleSubmit(onSubmit)} className="mt-6 flex flex-col gap-5">
        {errors.root?.server?.message && (
          <p
            role="alert"
            className="rounded-md bg-destructive/10 px-3.5 py-3 text-sm text-destructive"
          >
            {errors.root.server.message}
          </p>
        )}
        <OrderField
          id="order-name"
          label="Full name"
          autoComplete="name"
          error={errors.name?.message}
          {...register('name')}
        />
        <OrderField
          id="order-phone"
          label="Phone"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          placeholder="01712345678"
          error={errors.phone?.message}
          {...register('phone')}
        />
        <OrderField
          id="order-email"
          label="Email"
          optional
          type="email"
          autoComplete="email"
          error={errors.email?.message}
          {...register('email')}
        />
        <OrderField
          id="order-address"
          label="Delivery address"
          multiline
          autoComplete="street-address"
          hint="House, road, area and city"
          error={errors.address?.message}
          {...register('address')}
        />
        <OrderField
          id="order-note"
          label="Note"
          optional
          multiline
          hint="A good time to call, or anything the courier should know"
          error={errors.note?.message}
          {...register('note')}
        />

        <div className="mt-2 flex flex-col gap-3">
          <p className="text-sm text-muted-foreground">
            We'll call you on this number to confirm your order before we ship it. You pay in cash
            when it arrives.
          </p>
          <Button
            type="submit"
            size="lg"
            disabled={isSubmitting || !canSubmit}
            className="h-12 rounded-full text-base"
          >
            {isSubmitting ? 'Placing order…' : 'Place order'}
          </Button>
          {!canSubmit && (
            <p className="text-sm text-gold-deep">Fix the items marked in your cart first.</p>
          )}
        </div>
      </form>
    </section>
  );
}
