const orderDateFormatter = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium' });

/** An ISO timestamp from the API as a short date, e.g. "5 Dec 2026". */
export function formatOrderDate(iso: string): string {
  return orderDateFormatter.format(new Date(iso));
}

const dateTimeFormatter = new Intl.DateTimeFormat('en-GB', {
  dateStyle: 'medium',
  timeStyle: 'short',
});

/** An ISO timestamp with the time, e.g. "5 Dec 2026, 14:05". Used where staff need the hour. */
export function formatDateTime(iso: string): string {
  return dateTimeFormatter.format(new Date(iso));
}
