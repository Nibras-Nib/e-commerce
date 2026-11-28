import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';

import { ApiRequestError } from '@/lib/api-client';

/**
 * Shows an API error on the form: validation details go next to their fields,
 * EMAIL_TAKEN goes on the email field, anything else becomes a form-level message.
 */
export function applyServerErrors<T extends FieldValues>(
  error: unknown,
  fields: readonly Path<T>[],
  setError: UseFormSetError<T>,
): void {
  if (!(error instanceof ApiRequestError)) {
    setError('root.server', { message: 'Something went wrong. Please try again.' });
    return;
  }

  const findField = (path: string): Path<T> | undefined => fields.find((field) => field === path);
  const isField = (path: string): path is Path<T> => findField(path) !== undefined;

  if (error.code === 'VALIDATION_ERROR') {
    let unmatched = false;
    for (const detail of error.details) {
      if (isField(detail.path)) setError(detail.path, { message: detail.message });
      else unmatched = true;
    }
    if (unmatched || error.details.length === 0) {
      setError('root.server', { message: error.message });
    }
    return;
  }

  const emailField = findField('email');
  if (error.code === 'EMAIL_TAKEN' && emailField) {
    setError(emailField, { message: error.message });
    return;
  }

  setError('root.server', { message: error.message });
}
