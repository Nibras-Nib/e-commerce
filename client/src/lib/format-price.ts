const priceFormatter = new Intl.NumberFormat('en-BD', {
  style: 'currency',
  currency: 'BDT',
  maximumFractionDigits: 0,
});

/** Formats an integer amount in cents (paisa) as a BDT price for display. */
export function formatPrice(cents: number): string {
  return priceFormatter.format(cents / 100);
}
