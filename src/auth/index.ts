import { localAuth } from './local';
import { supabase, supabaseAuth } from './supabase';
import type { AuthClient } from './types';

export * from './types';
export { DEMO_INVITE } from './local';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
// Either name works for the anon (publishable) key. Each is written out in full
// because Expo only inlines EXPO_PUBLIC_ variables it can see by name.
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || process.env.EXPO_PUBLIC_SUPABASE_KEY;

/**
 * The accounts backend: Supabase when EXPO_PUBLIC_SUPABASE_URL and
 * EXPO_PUBLIC_SUPABASE_ANON_KEY (or EXPO_PUBLIC_SUPABASE_KEY) are set, the local dev version until then.
 */
export const auth: AuthClient = url && anonKey ? supabaseAuth(url, anonKey) : localAuth;

/** The Supabase client, when accounts live there. Leagues are played online with it. */
export const db = url && anonKey ? supabase(url, anonKey) : undefined;
