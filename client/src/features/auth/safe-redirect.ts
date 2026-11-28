/** Only same-site paths are allowed as a post-login destination (no `//evil.com`). */
export function safeRedirect(target: string | null): string {
  if (!target || !target.startsWith('/') || target.startsWith('//')) return '/';
  return target;
}
