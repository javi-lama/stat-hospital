import { createClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error('Missing Supabase environment variables');
}

export const supabase = createClient<Database>(supabaseUrl, supabaseAnonKey);

/** An update that matches no row is a failure, even though PostgREST reports success. */
export const assertUpdated = (rows: unknown[] | null, what: string): void => {
    if (!rows || rows.length === 0) throw new Error(`${what}: no row was updated`);
};
