import { createClient } from '@supabase/supabase-js';
import type { Database } from './database.types.ts';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;

if (!url || !key) {
  throw new Error('VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY must be set (see apps/web/.env.example).');
}

// Invite and password-recovery links put the link type into the URL hash, which the
// client clears while creating the session, so remember it before creating the client.
const hash = new URLSearchParams(window.location.hash.slice(1));
export const initialAuthLinkType = hash.get('type');

export const supabase = createClient<Database>(url, key);

export type Tables<T extends keyof Database['public']['Tables']> = Database['public']['Tables'][T]['Row'];
export type Language = Database['public']['Enums']['language'];
export const LANGUAGES: Language[] = ['ru', 'es', 'en'];
