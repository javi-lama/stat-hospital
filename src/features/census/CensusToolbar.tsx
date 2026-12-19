import { useState } from 'react';
import { toast } from 'sonner';
import { cn } from '@/lib/cn';
import { formatDateForUI } from '@/lib/dateUtils';
import { TASK_META } from '@/lib/taskMeta';
import type { Workspace } from '@/layout/useWorkspace';
import { TASK_TYPES } from '@/types/domain';
import { ConfirmDialog } from '@/ui/ConfirmDialog';
import { DropdownMenu } from '@/ui/DropdownMenu';
import { Icon } from '@/ui/Icon';
import { generateHandoffText, type HandoffMode } from './handoffGenerator';
import type { CensusFilters } from './useCensusFilters';

interface CensusToolbarProps {
    workspace: Workspace;
    filters: CensusFilters;
    isConfigMode: boolean;
    onToggleConfigMode: () => void;
}

const BUTTON_CLASS = 'relative border border-primary text-sm font-bold min-h-11 py-2 px-3 sm:px-4 rounded-lg shadow-sm flex items-center gap-2 transition-all active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:opacity-50 disabled:pointer-events-none';
const OUTLINE_CLASS = 'bg-white text-primary hover:bg-primary hover:text-white';
/** A bottom sheet on phones, a dropdown from sm up. */
const PANEL_CLASS = 'fixed bottom-0 inset-x-0 rounded-t-2xl max-h-[60vh] overflow-y-auto sm:absolute sm:bottom-auto sm:inset-x-auto sm:left-0 sm:mt-2 sm:w-56 sm:rounded-xl sm:max-h-none border-border-light p-3 sm:p-2 flex flex-col gap-1';
const PANEL_TITLE_CLASS = 'px-3 py-2 text-xs font-bold text-gray-500 uppercase tracking-wider';
const ITEM_CLASS = 'w-full text-left flex items-center gap-3 px-3 py-2 hover:bg-gray-50 rounded-lg cursor-pointer transition-colors text-sm font-medium';

function FilterOption({ label, isChecked, onToggle }: { label: string; isChecked: boolean; onToggle: () => void }) {
    return (
        <label className={ITEM_CLASS}>
            <input type="checkbox" checked={isChecked} onChange={onToggle} className="size-4 accent-primary" />
            {label}
        </label>
    );
}

export function CensusToolbar({ workspace, filters, isConfigMode, onToggleConfigMode }: CensusToolbarProps) {
    const { census: { patients, actions }, selectedDate, isToday } = workspace;
    const [isImporting, setIsImporting] = useState(false);
    const [isConfirmingClear, setIsConfirmingClear] = useState(false);

    const importPending = async () => {
        setIsImporting(true);
        await actions.importPending(selectedDate);
        setIsImporting(false);
    };

    const copyHandoff = async (mode: HandoffMode) => {
        const text = generateHandoffText(patients, mode);
        if (!text) {
            toast.info('No hay tareas pendientes para entregar');
            return;
        }
        try {
            await navigator.clipboard.writeText(text);
            toast.success('Entrega copiada al portapapeles');
        } catch (error) {
            console.error('[handoff] copy failed:', error);
            toast.error('Error al copiar al portapapeles');
        }
    };

    return (
        <div className="flex flex-wrap justify-between items-start mb-6 gap-2 sm:gap-4">
            <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                {isToday && (
                    <>
                        <button
                            type="button"
                            onClick={() => void importPending()}
                            disabled={isImporting}
                            aria-label="Importar tareas pendientes de ayer"
                            className={cn(BUTTON_CLASS, OUTLINE_CLASS)}
                        >
                            <Icon name="autorenew" className={cn(isImporting && 'animate-spin')} />
                            <span className="hidden sm:inline">Importar Pendientes</span>
                        </button>
                        <div className="hidden sm:block w-px h-8 bg-border-light mx-1" />
                    </>
                )}

                <DropdownMenu
                    keepOpenOnClick
                    panelClassName={PANEL_CLASS}
                    trigger={(props) => (
                        <button
                            {...props}
                            type="button"
                            aria-label="Filtrar tareas"
                            className={cn(BUTTON_CLASS, filters.activeCount > 0 ? 'bg-primary/10 text-primary' : OUTLINE_CLASS)}
                        >
                            <Icon name="filter_list" />
                            <span className="hidden sm:inline">Filtrar</span>
                            {filters.activeCount > 0 && (
                                <span className="absolute -top-1.5 -right-1.5 size-5 bg-primary text-white text-[10px] rounded-full flex items-center justify-center shadow-sm">
                                    {filters.activeCount}
                                </span>
                            )}
                        </button>
                    )}
                >
                    <p className={PANEL_TITLE_CLASS}>Modo Enfoque</p>
                    <FilterOption label="Tareas Incompletas" isChecked={filters.isPendingOnly} onToggle={filters.togglePendingOnly} />
                    <div className="h-px shrink-0 bg-border-light my-1 mx-2" />
                    {TASK_TYPES.map((type) => (
                        <FilterOption
                            key={type}
                            label={TASK_META[type].label}
                            isChecked={filters.types.has(type)}
                            onToggle={() => filters.toggleType(type)}
                        />
                    ))}
                </DropdownMenu>

                <DropdownMenu
                    panelClassName={PANEL_CLASS}
                    trigger={(props) => (
                        <button {...props} type="button" aria-label="Generar reporte de entrega" className={cn(BUTTON_CLASS, OUTLINE_CLASS)}>
                            <Icon name="assignment" />
                            <span className="hidden sm:inline">Entregar Guardia</span>
                        </button>
                    )}
                >
                    <p className={PANEL_TITLE_CLASS}>Generar Reporte</p>
                    <button type="button" onClick={() => void copyHandoff('all')} className={ITEM_CLASS}>
                        <Icon name="description" />
                        Todas las Tareas
                    </button>
                    <button type="button" onClick={() => void copyHandoff('missing')} className={ITEM_CLASS}>
                        <Icon name="warning" className="text-orange-500" />
                        Solo Pendientes
                    </button>
                </DropdownMenu>

                <button
                    type="button"
                    onClick={onToggleConfigMode}
                    aria-pressed={isConfigMode}
                    aria-label="Editar camas"
                    className={cn(BUTTON_CLASS, isConfigMode ? 'bg-primary text-white hover:bg-primary/90' : OUTLINE_CLASS)}
                >
                    <Icon name={isConfigMode ? 'check' : 'tune'} />
                    <span className="hidden sm:inline">{isConfigMode ? 'Listo' : 'Editar Camas'}</span>
                </button>
            </div>

            <button
                type="button"
                onClick={() => setIsConfirmingClear(true)}
                disabled={patients.every((patient) => patient.tasks.length === 0)}
                className="px-3 py-1.5 text-xs font-bold text-red-600 bg-red-50 hover:bg-red-100 rounded-md transition-colors disabled:opacity-50 disabled:pointer-events-none"
            >
                BORRAR TAREAS
            </button>

            {isConfirmingClear && (
                <ConfirmDialog
                    title="¿Borrar todas las tareas?"
                    message={`Se borrarán todas las tareas del servicio para ${formatDateForUI(selectedDate)}. Podrás deshacerlo durante unos segundos.`}
                    confirmLabel="Borrar todas"
                    onConfirm={() => void actions.clearTasks()}
                    onClose={() => setIsConfirmingClear(false)}
                />
            )}
        </div>
    );
}
