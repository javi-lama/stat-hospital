import { beforeEach, describe, expect, it, vi } from 'vitest';
import { subscribeToWard, type WardRow } from './realtime';

type PostgresListener = (payload: { eventType: string; new: Record<string, unknown> }) => void;
type SubscribeCallback = (status: string, error?: { message: string }) => void;

interface MockChannel {
    name: string;
    handlers: Map<string, PostgresListener>;
    onStatus?: SubscribeCallback;
    on: ReturnType<typeof vi.fn>;
    subscribe: ReturnType<typeof vi.fn>;
}

const mocks = vi.hoisted(() => {
    const channels: MockChannel[] = [];
    const createMockChannel = (name: string): MockChannel => {
        const handlers = new Map<string, PostgresListener>();
        const ch: MockChannel = {
            name,
            handlers,
            on: vi.fn((_event: string, filter: { table: string }, cb: PostgresListener) => {
                handlers.set(filter.table, cb);
                return ch;
            }),
            subscribe: vi.fn((cb: SubscribeCallback) => {
                ch.onStatus = cb;
                return ch;
            }),
        };
        channels.push(ch);
        return ch;
    };

    return {
        channels,
        channel: vi.fn(createMockChannel),
        removeChannel: vi.fn(async () => 'ok'),
    };
});

vi.mock('./supabase', () => ({
    supabase: {
        channel: mocks.channel,
        removeChannel: mocks.removeChannel,
    },
}));

describe('subscribeToWard (single multiplexed channel per ward)', () => {
    beforeEach(() => {
        mocks.channels.length = 0;
        mocks.channel.mockClear();
        mocks.removeChannel.mockClear();
    });

    it('shares one Supabase channel across census and evos-bh for the same ward and routes rows by table', async () => {
        const censusRows: WardRow[] = [];
        const censusStatuses: boolean[] = [];
        const trackingRows: WardRow[] = [];
        const trackingStatuses: boolean[] = [];

        const unsubCensus = subscribeToWard('census', {
            wardId: 'ward-a',
            tables: ['patients', 'tasks'],
            onRow: (row) => censusRows.push(row),
            onStatus: (live) => censusStatuses.push(live),
        });

        const unsubTracking = subscribeToWard('evos-bh', {
            wardId: 'ward-a',
            tables: ['daily_tracking'],
            onRow: (row) => trackingRows.push(row),
            onStatus: (live) => trackingStatuses.push(live),
        });

        expect(mocks.channel).toHaveBeenCalledTimes(1);
        const ch = mocks.channels[0]!;

        ch.onStatus?.('SUBSCRIBED');
        expect(censusStatuses).toEqual([true]);
        expect(trackingStatuses).toEqual([true]);

        // Task update reaches census only.
        ch.handlers.get('tasks')?.({ eventType: 'UPDATE', new: { id: 't1' } });
        expect(censusRows).toHaveLength(1);
        expect(censusRows[0]?.table).toBe('tasks');
        expect(trackingRows).toHaveLength(0);

        // Tracking upsert reaches evos-bh only.
        ch.handlers.get('daily_tracking')?.({ eventType: 'INSERT', new: { id: 'dt1' } });
        expect(trackingRows).toHaveLength(1);
        expect(trackingRows[0]?.table).toBe('daily_tracking');
        expect(censusRows).toHaveLength(1);

        // DELETE events are ignored.
        ch.handlers.get('tasks')?.({ eventType: 'DELETE', new: { id: 't1' } });
        expect(censusRows).toHaveLength(1);

        // Removing one subscriber keeps the shared channel open; removing the last closes it.
        unsubTracking();
        expect(mocks.removeChannel).not.toHaveBeenCalled();

        unsubCensus();
        expect(mocks.removeChannel).toHaveBeenCalledTimes(1);
        expect(mocks.removeChannel).toHaveBeenCalledWith(ch);
    });

    it('notifies late subscribers of an already-live hub via microtask without opening another channel', async () => {
        const unsubCensus = subscribeToWard('census', {
            wardId: 'ward-b',
            tables: ['patients', 'tasks'],
            onRow: () => undefined,
            onStatus: () => undefined,
        });

        mocks.channels[0]!.onStatus?.('SUBSCRIBED');

        const lateStatuses: boolean[] = [];
        const unsubTracking = subscribeToWard('evos-bh', {
            wardId: 'ward-b',
            tables: ['daily_tracking'],
            onRow: () => undefined,
            onStatus: (live) => lateStatuses.push(live),
        });

        expect(mocks.channel).toHaveBeenCalledTimes(1);
        expect(lateStatuses).toEqual([]);
        await Promise.resolve();
        expect(lateStatuses).toEqual([true]);

        unsubTracking();
        unsubCensus();
    });

    it('isolates channels across distinct wards and survives StrictMode mount-unmount-mount', () => {
        const unsub1 = subscribeToWard('census', {
            wardId: 'ward-c',
            tables: ['patients', 'tasks'],
            onRow: () => undefined,
            onStatus: () => undefined,
        });
        unsub1();
        expect(mocks.removeChannel).toHaveBeenCalledTimes(1);

        const unsub2 = subscribeToWard('census', {
            wardId: 'ward-c',
            tables: ['patients', 'tasks'],
            onRow: () => undefined,
            onStatus: () => undefined,
        });
        const unsubOther = subscribeToWard('census', {
            wardId: 'ward-d',
            tables: ['patients', 'tasks'],
            onRow: () => undefined,
            onStatus: () => undefined,
        });

        expect(mocks.channel).toHaveBeenCalledTimes(3);
        unsub2();
        unsubOther();
        expect(mocks.removeChannel).toHaveBeenCalledTimes(3);
    });
});
