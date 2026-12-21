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

interface Subscriber {
    tables: ReadonlySet<WardTable>;
    onRow: (change: WardRow) => void;
    onStatus: (isLive: boolean) => void;
    isActive: boolean;
}

interface WardHub {
    channel: ReturnType<typeof supabase.channel>;
    status: 'connecting' | 'live' | 'offline';
    subscribers: Set<Subscriber>;
}

const ALL_TABLES: readonly WardTable[] = ['patients', 'tasks', 'daily_tracking'];
const hubs = new Map<string, WardHub>();
let channelCount = 0;

const createHub = (wardId: string): WardHub => {
    // Unique name: StrictMode and quick ward switches mount again before the old channel closes.
    const channel = supabase.channel(`ward:${wardId}:${++channelCount}`);
    const hub: WardHub = { channel, status: 'connecting', subscribers: new Set() };

    for (const table of ALL_TABLES) {
        channel.on(
            'postgres_changes',
            { event: '*', schema: 'public', table, filter: `ward_id=eq.${wardId}` },
            (payload) => {
                if (hubs.get(wardId) !== hub || payload.eventType === 'DELETE') return;
                const change = { table, row: payload.new } as WardRow;
                for (const sub of [...hub.subscribers]) {
                    if (sub.isActive && sub.tables.has(table)) sub.onRow(change);
                }
            },
        );
    }

    channel.subscribe((status, error) => {
        if (hubs.get(wardId) !== hub) return;
        const isLive = status === 'SUBSCRIBED';
        if (error) console.error('[realtime]', wardId, status, error.message);
        hub.status = isLive ? 'live' : 'offline';
        for (const sub of [...hub.subscribers]) {
            if (sub.isActive) sub.onStatus(isLive);
        }
    });

    return hub;
};

/**
 * Live changes of one ward over a single shared Realtime channel per ward.
 * Changes made while disconnected are never delivered, so callers must reload when onStatus turns true.
 */
export const subscribeToWard = (_name: string, options: WardSubscription): (() => void) => {
    const { wardId, tables, onRow, onStatus } = options;
    let hub = hubs.get(wardId);
    if (!hub) {
        hub = createHub(wardId);
        hubs.set(wardId, hub);
    }

    const subscriber: Subscriber = {
        tables: new Set(tables),
        onRow,
        onStatus,
        isActive: true,
    };
    hub.subscribers.add(subscriber);

    // Late joiners (e.g. EVOS & BH mounting while census is already live) inherit current status.
    if (hub.status !== 'connecting') {
        const expectedHub = hub;
        queueMicrotask(() => {
            if (subscriber.isActive && hubs.get(wardId) === expectedHub && expectedHub.status !== 'connecting') {
                subscriber.onStatus(expectedHub.status === 'live');
            }
        });
    }

    return () => {
        subscriber.isActive = false;
        hub.subscribers.delete(subscriber);
        if (hub.subscribers.size === 0 && hubs.get(wardId) === hub) {
            hubs.delete(wardId);
            void supabase.removeChannel(hub.channel);
        }
    };
};
