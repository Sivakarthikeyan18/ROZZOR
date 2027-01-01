import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { StorageMode, SupabaseReadinessStatus } from '../src/shared/types.ts';

function isConfiguredValue(raw: string | undefined): boolean {
  const val = raw?.trim() ?? '';
  return val.length > 0 && !val.startsWith('MY_');
}

export function getSupabaseReadiness(): SupabaseReadinessStatus {
  const feUrl = isConfiguredValue(process.env.VITE_ROZZOR_SUPABASE_URL);
  const feAnon = isConfiguredValue(process.env.VITE_ROZZOR_SUPABASE_ANON_KEY);
  const srvUrl = isConfiguredValue(process.env.ROZZOR_SUPABASE_URL);
  const srvService = isConfiguredValue(process.env.ROZZOR_SUPABASE_SERVICE_ROLE_KEY);
  const forceSupabase = process.env.ROZZOR_FORCE_SUPABASE?.trim().toLowerCase() === 'true';

  let mode: StorageMode = 'dev_preview_memory';
  if (forceSupabase && srvUrl && srvService) {
    mode = 'supabase';
  }

  return {
    mode,
    frontendUrlConfigured: feUrl,
    frontendAnonConfigured: feAnon,
    serverUrlConfigured: srvUrl,
    serverServiceKeyConfigured: srvService,
    serviceKeyExposedToClient: false,
    productionStrictMode: false,
    projectIsolationNote:
      'Dedicated ROZZOR_SUPABASE_* environment variables only. Completely isolated from StockWise.',
  };
}

let cachedClient: SupabaseClient | null = null;

/**
 * Returns the server-side privileged Supabase client when ROZZOR_SUPABASE_URL
 * and ROZZOR_SUPABASE_SERVICE_ROLE_KEY are configured. Never import in frontend code.
 */
export function getSupabaseAdmin(): SupabaseClient | null {
  if (!isConfiguredValue(process.env.ROZZOR_SUPABASE_URL) || !isConfiguredValue(process.env.ROZZOR_SUPABASE_SERVICE_ROLE_KEY)) {
    return null;
  }
  if (!cachedClient) {
    cachedClient = createClient(
      process.env.ROZZOR_SUPABASE_URL!.trim(),
      process.env.ROZZOR_SUPABASE_SERVICE_ROLE_KEY!.trim(),
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
        },
      }
    );
  }
  return cachedClient;
}
