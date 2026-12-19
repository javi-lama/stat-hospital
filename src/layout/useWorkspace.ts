import { useOutletContext } from 'react-router-dom';
import type { Census } from '@/features/census/useCensus';
import type { Ward } from '@/types/domain';

/** What the screens of a ward share: the day on screen and its census. */
export interface Workspace {
    ward: Ward;
    selectedDate: Date;
    isToday: boolean;
    census: Census;
}

export const useWorkspace = () => useOutletContext<Workspace>();
