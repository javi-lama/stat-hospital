import type { Ward } from '@/types/domain';

const ACTIVE_WARD_KEY = 'stat_active_ward_id';
const RECENT_WARDS_KEY = 'stat_recent_wards';
const WARD_USER_KEY = 'stat_ward_user_id';
const MAX_RECENT = 3;

export interface WardSelection {
    active: Ward | null;
    recent: Ward[];
    /** Account that chose these wards, so another doctor on a shared PC never inherits them. */
    userId: string | null;
}

export const NO_WARD: WardSelection = { active: null, recent: [], userId: null };

const isNonEmptyString = (value: unknown): value is string =>
    typeof value === 'string' && value.trim().length > 0;

export const isWard = (value: unknown): value is Ward =>
    typeof value === 'object'
    && value !== null
    && 'id' in value && isNonEmptyString(value.id)
    && 'name' in value && isNonEmptyString(value.name);

export const readWards = (): WardSelection => {
    try {
        const stored: unknown = JSON.parse(localStorage.getItem(RECENT_WARDS_KEY) ?? '[]');
        const recent = Array.isArray(stored) ? stored.filter(isWard) : [];
        const activeId = localStorage.getItem(ACTIVE_WARD_KEY);
        const rawUserId = localStorage.getItem(WARD_USER_KEY);
        const userId = isNonEmptyString(rawUserId) ? rawUserId : null;
        return { active: recent.find((ward) => ward.id === activeId) ?? null, recent, userId };
    } catch {
        return NO_WARD;
    }
};

export const saveWards = ({ active, recent, userId }: WardSelection): void => {
    try {
        if (active) localStorage.setItem(ACTIVE_WARD_KEY, active.id);
        else localStorage.removeItem(ACTIVE_WARD_KEY);
        if (recent.length > 0) localStorage.setItem(RECENT_WARDS_KEY, JSON.stringify(recent));
        else localStorage.removeItem(RECENT_WARDS_KEY);
        if (userId) localStorage.setItem(WARD_USER_KEY, userId);
        else localStorage.removeItem(WARD_USER_KEY);
    } catch {
        // Private mode or full storage quota: keep working in memory instead of crashing AppProvider.
    }
};

export const selectWard = ({ recent, userId }: WardSelection, ward: Ward): WardSelection => ({
    active: ward,
    recent: [ward, ...recent.filter(({ id }) => id !== ward.id)].slice(0, MAX_RECENT),
    userId,
});

/** Binds stored wards to the signed-in user, or clears them when a different user signs in. */
export const reconcileWardUser = (current: WardSelection, signedInUserId: string): WardSelection => {
    if (current.userId && current.userId !== signedInUserId) {
        return { active: null, recent: [], userId: signedInUserId };
    }
    return current.userId === signedInUserId ? current : { ...current, userId: signedInUserId };
};
