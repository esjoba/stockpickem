import { localAuth } from './local';
import { supabaseAuth } from './supabase';
import type { AuthClient } from './types';

export * from './types';
export { DEMO_INVITE } from './local';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

/**
 * The accounts backend: Supabase when EXPO_PUBLIC_SUPABASE_URL and
 * EXPO_PUBLIC_SUPABASE_ANON_KEY are set, the local dev version until then.
 */
export const auth: AuthClient = url && anonKey ? supabaseAuth(url, anonKey) : localAuth;
