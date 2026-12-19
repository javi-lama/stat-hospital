import { useAppContext } from '@/app/useAppContext';
import { WardLobby } from '@/features/ward/WardLobby';
import { WardWorkspace } from './WardWorkspace';

/** The key discards every piece of a ward's data when switching to another. */
export function MainLayout() {
    const { activeWard } = useAppContext();
    return activeWard ? <WardWorkspace key={activeWard.id} ward={activeWard} /> : <WardLobby />;
}
