import { act } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { WardRow } from '@/services/realtime';
import { renderHook } from '@/test/renderHook';
import { useWardDay } from './useWardDay';

interface CapturedChannel {
    onRow: (change: WardRow) => void;
    onStatus: (isLive: boolean) => void;
    closed: boolean;
}

const channels: CapturedChannel[] = [];

vi.mock('@/services/realtime', () => ({
    subscribeToWard: (_name: string, opts: { onRow: (c: WardRow) => void; onStatus: (live: boolean) => void }) => {
        const entry: CapturedChannel = { onRow: opts.onRow, onStatus: opts.onStatus, closed: false };
        channels.push(entry);
        return () => {
            entry.closed = true;
        };
    },
}));

const TABLES = ['tasks'] as const;

const deferred = <T>() => {
    let resolve!: (value: T) => void;
    let reject!: (reason?: unknown) => void;
    const promise = new Promise<T>((res, rej) => {
        resolve = res;
        reject = rej;
    });
    return { promise, resolve, reject };
};

describe('useWardDay (StrictMode & concurrency)', () => {
    beforeEach(() => {
        channels.length = 0;
        vi.spyOn(console, 'error').mockImplementation(() => undefined);
    });

    it('loads once under StrictMode (aborting the simulated unmount) and does NOT double-fetch on initial SUBSCRIBED', async () => {
        const signals: AbortSignal[] = [];
        const load = vi.fn(async (_ward: string, day: string, signal: AbortSignal) => {
            signals.push(signal);
            return [`data:${day}`];
        });

        const hook = await renderHook(
            ({ date }) => useWardDay({ name: 'test', wardId: 'w1', date, load, tables: TABLES, onRow: () => undefined }),
            { date: '2026-12-19' },
        );

        // StrictMode mounts twice: first signal was aborted on cleanup, second completed.
        expect(signals[0]?.aborted).toBe(true);
        expect(signals.at(-1)?.aborted).toBe(false);
        expect(channels[0]?.closed).toBe(true);
        const activeChannel = channels.at(-1)!;
        expect(activeChannel.closed).toBe(false);
        expect(hook.current.data).toEqual(['data:2026-12-19']);

        const callsBeforeSubscribe = load.mock.calls.length;
        await act(async () => {
            activeChannel.onStatus(true);
        });
        expect(hook.current.connection).toBe('live');
        // Initial connection must not trigger a duplicate full fetch.
        expect(load.mock.calls.length).toBe(callsBeforeSubscribe);

        await hook.unmount();
        expect(activeChannel.closed).toBe(true);
    });

    it('prevents a slow Day A response from overwriting a fast Day B after quick date navigation (C3)', async () => {
        const slowYesterday = deferred<string>();
        const fastToday = deferred<string>();
        const capturedSignals = new Map<string, AbortSignal>();

        const load = vi.fn((_ward: string, day: string, signal: AbortSignal) => {
            capturedSignals.set(day, signal);
            return day === '2026-12-18' ? slowYesterday.promise : fastToday.promise;
        });

        const hook = await renderHook(
            ({ date }) => useWardDay({ name: 'race', wardId: 'w1', date, load, tables: TABLES, onRow: () => undefined }),
            { date: '2026-12-18' },
        );

        await hook.rerender({ date: '2026-12-19' });
        expect(capturedSignals.get('2026-12-18')?.aborted).toBe(true);

        await act(async () => {
            fastToday.resolve('TODAY_DATA');
            await fastToday.promise;
        });
        expect(hook.current.data).toBe('TODAY_DATA');

        // Late resolution from yesterday arrives after today is already rendered.
        await act(async () => {
            slowYesterday.resolve('STALE_YESTERDAY');
            await slowYesterday.promise;
        });
        expect(hook.current.data).toBe('TODAY_DATA');

        await hook.unmount();
    });

    it('never clobbers newer in-memory mutations even if all 3 reload attempts become outdated', async () => {
        const attempts = [deferred<string>(), deferred<string>(), deferred<string>()];
        let isIntercepting = false;
        let attemptIdx = 0;
        const load = vi.fn(async () => {
            if (!isIntercepting) return 'INITIAL';
            return attempts[attemptIdx++]!.promise;
        });

        const hook = await renderHook(
            () => useWardDay({ name: 'clobber', wardId: 'w1', date: '2026-12-19', load, tables: TABLES, onRow: () => undefined }),
        );
        expect(hook.current.data).toBe('INITIAL');
        isIntercepting = true;

        let reloadDone = false;
        await act(async () => {
            void hook.current.reload().then(() => {
                reloadDone = true;
            });
        });

        for (let i = 0; i < 3; i++) {
            await act(async () => {
                hook.current.update(() => `OPTIMISTIC_${i + 1}`);
                attempts[i]!.resolve(`STALE_SERVER_${i + 1}`);
                await attempts[i]!.promise;
            });
        }

        expect(reloadDone).toBe(true);
        // Must keep OPTIMISTIC_3 instead of overwriting with STALE_SERVER_3 on MAX_ATTEMPTS!
        expect(hook.current.data).toBe('OPTIMISTIC_3');
        await hook.unmount();
    });

    it('reloads automatically on Realtime reconnection after a disconnect and after booting offline', async () => {
        let shouldFail = true;
        let version = 0;
        const load = vi.fn(async () => {
            if (shouldFail) throw new Error('Network down');
            return `V${++version}`;
        });

        const hook = await renderHook(
            () => useWardDay({ name: 'net', wardId: 'w1', date: '2026-12-19', load, tables: TABLES, onRow: () => undefined }),
        );
        expect(hook.current.hasFailed).toBe(true);
        expect(hook.current.data).toBeUndefined();

        const activeChannel = channels.at(-1)!;
        // Network recovers and Realtime subscribes: should auto-reload and clear failure!
        shouldFail = false;
        await act(async () => {
            activeChannel.onStatus(true);
        });
        expect(hook.current.hasFailed).toBe(false);
        expect(hook.current.data).toBe('V1');

        // Mid-shift disconnect followed by reconnection triggers catch-up reload.
        await act(async () => {
            activeChannel.onStatus(false);
        });
        expect(hook.current.connection).toBe('offline');

        await act(async () => {
            activeChannel.onStatus(true);
        });
        expect(hook.current.connection).toBe('live');
        expect(hook.current.data).toBe('V2');

        await hook.unmount();
    });
});
