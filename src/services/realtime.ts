import type { Database } from '@/types/database';
import { supabase } from './supabase';

type Tables = Database['public']['Tables'];
export type WardTable = 'patients' | 'tasks' | 'daily_tracking';
export type WardRow = { [T in WardTable]: { table: T; row: Tables[T]['Row'] } }[WardTable];

interface WardSubscription {
    wardId: string;
    tables: readonly WardTable[];
    /** Inserted and updated rows of the ward. Soft deletes arrive as updates. */
    onRow: (change: WardRow) => void;
    /** True once connected (and after every reconnection), false when the connection drops. */
    onStatus: (isLive: boolean) => void;
}

let channelCount = 0;

/**
 * Live changes of one ward. Changes made while disconnected are never delivered,
 * so callers must reload when onStatus turns true.
 */
export const subscribeToWard = (name: string, options: WardSubscription): (() => void) => {
    const { wardId, tables, onRow, onStatus } = options;
    let isActive = true;
    // Unique name: StrictMode and quick tab switches mount again before the old channel closes.
    const channel = supabase.channel(`${name}:${wardId}:${++channelCount}`);

    for (const table of tables) {
        channel.on(
            'postgres_changes',
            { event: '*', schema: 'public', table, filter: `ward_id=eq.${wardId}` },
            (payload) => {
                if (isActive && payload.eventType !== 'DELETE') onRow({ table, row: payload.new } as WardRow);
            },
        );
    }

    channel.subscribe((status, error) => {
        if (!isActive) return;
        if (error) console.error('[realtime]', name, status, error.message);
        onStatus(status === 'SUBSCRIBED');
    });

    return () => {
        isActive = false;
        void supabase.removeChannel(channel);
    };
};
