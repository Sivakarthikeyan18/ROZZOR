/**
 * Independent ROZZOR Supabase browser configuration.
 *
 * Security boundaries:
 * - Reads ONLY browser-safe VITE_ROZZOR_SUPABASE_* variables.
 * - Never references StockWise credentials or service-role keys.
 */
export interface PublicSupabaseConfig {
  url: string;
  anonKey: string;
  isConfigured: boolean;
}

export function getRozzorPublicSupabaseConfig(): PublicSupabaseConfig {
  const url = String(import.meta.env.VITE_ROZZOR_SUPABASE_URL ?? '').trim();
  const anonKey = String(import.meta.env.VITE_ROZZOR_SUPABASE_ANON_KEY ?? '').trim();

  const validUrl =
    url.length > 0 &&
    !url.includes('MY_') &&
    (url.startsWith('https://') || url.startsWith('http://'));
  const validKey = anonKey.length > 0 && !anonKey.includes('MY_');

  return {
    url: validUrl ? url : '',
    anonKey: validKey ? anonKey : '',
    isConfigured: validUrl && validKey,
  };
}
