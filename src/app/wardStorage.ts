import type { Ward } from '@/types/domain';

const ACTIVE_WARD_KEY = 'stat_active_ward_id';
const RECENT_WARDS_KEY = 'stat_recent_wards';
const MAX_RECENT = 3;

export interface WardSelection {
    active: Ward | null;
    recent: Ward[];
}

export const NO_WARD: WardSelection = { active: null, recent: [] };

const isWard = (value: unknown): value is Ward =>
    typeof value === 'object' && value !== null && 'id' in value && 'name' in value;

export const readWards = (): WardSelection => {
    try {
        const stored: unknown = JSON.parse(localStorage.getItem(RECENT_WARDS_KEY) ?? '[]');
        const recent = Array.isArray(stored) ? stored.filter(isWard) : [];
        const activeId = localStorage.getItem(ACTIVE_WARD_KEY);
        return { active: recent.find((ward) => ward.id === activeId) ?? null, recent };
    } catch {
        return NO_WARD;
    }
};

export const saveWards = ({ active, recent }: WardSelection): void => {
    if (active) localStorage.setItem(ACTIVE_WARD_KEY, active.id);
    else localStorage.removeItem(ACTIVE_WARD_KEY);
    if (recent.length > 0) localStorage.setItem(RECENT_WARDS_KEY, JSON.stringify(recent));
    else localStorage.removeItem(RECENT_WARDS_KEY);
};

export const selectWard = ({ recent }: WardSelection, ward: Ward): WardSelection => ({
    active: ward,
    recent: [ward, ...recent.filter(({ id }) => id !== ward.id)].slice(0, MAX_RECENT),
});
