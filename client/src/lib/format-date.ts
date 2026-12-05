const orderDateFormatter = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium' });

/** An ISO timestamp from the API as a short date, e.g. "5 Dec 2026". */
export function formatOrderDate(iso: string): string {
  return orderDateFormatter.format(new Date(iso));
}
