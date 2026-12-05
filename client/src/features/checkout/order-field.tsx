import type { ComponentProps, JSX } from 'react';

import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';

type Common = { id: string; label: string; error?: string; hint?: string; optional?: boolean };

type OrderFieldProps =
  | (Common & { multiline?: false } & ComponentProps<typeof Input>)
  | (Common & { multiline: true } & ComponentProps<typeof Textarea>);

const CONTROL = 'bg-card px-3.5 text-base';

/** A labelled input or textarea with an inline error, wired up for screen readers. */
export function OrderField(props: OrderFieldProps): JSX.Element {
  const { id, label, error, hint, optional = false } = props;
  const messageId = `${id}-message`;
  const message = error ?? hint;
  const a11y = {
    id,
    'aria-invalid': error ? true : undefined,
    'aria-describedby': message ? messageId : undefined,
  } as const;

  let control: JSX.Element;
  if (props.multiline) {
    const { multiline: _m, label: _l, error: _e, hint: _h, optional: _o, ...rest } = props;
    control = <Textarea {...rest} {...a11y} className={`${CONTROL} min-h-24 py-2.5`} />;
  } else {
    const { multiline: _m, label: _l, error: _e, hint: _h, optional: _o, ...rest } = props;
    control = <Input {...rest} {...a11y} className={`${CONTROL} h-11`} />;
  }

  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id} className="text-sm font-medium">
        {label}
        {optional && <span className="font-normal text-muted-foreground">(optional)</span>}
      </Label>
      {control}
      {message && (
        <p
          id={messageId}
          className={error ? 'text-sm text-destructive' : 'text-sm text-muted-foreground'}
        >
          {message}
        </p>
      )}
    </div>
  );
}
