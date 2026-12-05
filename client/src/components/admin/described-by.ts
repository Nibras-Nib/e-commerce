/** The ids a control should list in `aria-describedby`, matching FormField's hint and error. */
export function describedBy(id: string, hint?: string, error?: string): string | undefined {
  // FormField shows the error in place of the hint, so only one of them is ever on screen.
  if (error) return `${id}-error`;
  return hint ? `${id}-hint` : undefined;
}
