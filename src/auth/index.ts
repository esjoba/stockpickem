import { localAuth } from './local';
import type { AuthClient } from './types';

export * from './types';
export { DEMO_INVITE } from './local';

/** The accounts backend: Supabase once it is configured, the local dev version until then. */
export const auth: AuthClient = localAuth;
