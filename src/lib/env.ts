/**
 * Returns true only in local / AI Studio development preview environments.
 * Returns false once built for production or accessed via the shared/deployed URL.
 */
export function isDevEnvironment(): boolean {
  if (import.meta.env.DEV) return true;
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname;
  return (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host.startsWith('ais-dev-')
  );
}
