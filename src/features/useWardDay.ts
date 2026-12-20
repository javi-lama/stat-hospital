import { useCallback, useEffect, useEffectEvent, useRef, useState } from 'react';
import { subscribeToWard, type WardRow, type WardTable } from '@/services/realtime';

export type Connection = 'connecting' | 'live' | 'offline';

interface WardDayStore<T> {
    /** The day on screen. Undefined while it loads. */
    data: T | undefined;
    /** Applies a change to every stored day. Return the same reference to leave a day as it is. */
    update: (change: (data: T, date: string) => T) => void;
    reload: () => Promise<void>;
}

interface WardDayOptions<T> {
    /** Realtime channel name. */
    name: string;
    wardId: string;
    /** Day on screen, YYYY-MM-DD. */
    date: string;
    /** Must be stable. */
    load: (wardId: string, date: string, signal: AbortSignal) => Promise<T>;
    /** Must be stable. */
    tables: readonly WardTable[];
    onRow: (change: WardRow, store: WardDayStore<T>) => void;
}

const MAX_ATTEMPTS = 3;

/**
 * Data of one ward, one day at a time, kept live.
 *
 * Every day is stored under its own date. A slow response can therefore never show up
 * under another date, and going back to a visited day is instant while it reloads.
 * The data lives in this component only: switching ward or signing out discards it.
 */
export function useWardDay<T>({ name, wardId, date, load, tables, onRow }: WardDayOptions<T>) {
    const [days, setDays] = useState<ReadonlyMap<string, T>>(new Map());
    const [failedDate, setFailedDate] = useState<string | null>(null);
    const [connection, setConnection] = useState<Connection>('connecting');
    const request = useRef<AbortController | null>(null);
    const dateOnScreen = useRef(date);
    /** True once the live channel drops, so only a reconnection triggers an extra catch-up load. */
    const hasDisconnected = useRef(false);
    /** Counts changes, to notice the ones that happen while a request is in flight. */
    const revision = useRef(0);

    const update = useCallback<WardDayStore<T>['update']>((change) => {
        revision.current += 1;
        setDays((prev) => {
            const next = new Map([...prev].map(([day, data]) => [day, change(data, day)]));
            return [...prev].some(([day, data]) => next.get(day) !== data) ? next : prev;
        });
    }, []);

    /** Loads the day on screen, even when called by an action that began on another day. */
    const reload = useCallback(async () => {
        const date = dateOnScreen.current;
        request.current?.abort();
        const controller = new AbortController();
        request.current = controller;
        try {
            for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
                const startedAt = revision.current;
                const data = await load(wardId, date, controller.signal);
                if (controller.signal.aborted) return;
                // The response may miss a change made meanwhile: never overwrite newer data on screen.
                const isOutdated = revision.current !== startedAt;
                setDays((prev) => (isOutdated && prev.has(date) ? prev : new Map(prev).set(date, data)));
                setFailedDate(null);
                if (!isOutdated) return;
            }
        } catch (error) {
            if (controller.signal.aborted) return;
            console.error(`[${name}] load failed:`, error);
            setFailedDate(date);
        } finally {
            if (request.current === controller) request.current = null;
        }
    }, [name, wardId, load]);

    useEffect(() => {
        dateOnScreen.current = date;
        void reload();
        return () => request.current?.abort();
    }, [date, reload]);

    const data = days.get(date);
    const handleRow = useEffectEvent((change: WardRow) => onRow(change, { data, update, reload }));
    const handleStatus = useEffectEvent((isLive: boolean) => {
        setConnection(isLive ? 'live' : 'offline');
        if (!isLive) {
            hasDisconnected.current = true;
            return;
        }
        if (!hasDisconnected.current && failedDate === null) return;
        hasDisconnected.current = false;
        // Catch up with whatever happened while disconnected.
        if (request.current) revision.current += 1;
        else void reload();
    });

    useEffect(
        () => subscribeToWard(name, {
            wardId,
            tables,
            onRow: (change) => handleRow(change),
            onStatus: (isLive) => handleStatus(isLive),
        }),
        [name, wardId, tables],
    );

    return { data, hasFailed: failedDate === date, connection, update, reload };
}
