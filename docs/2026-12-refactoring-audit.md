# STAT. — Plan Maestro de Refactorización Total e Infraestructura

> [!WARNING]
> **Documento histórico.** Es la auditoría previa a la refactorización de diciembre de 2026. Las reglas vigentes están en [`AGENTS.md`](../AGENTS.md). No apliques sus propuestas tal cual: al verificarlas, varias resultaron falsas.
>
> | Punto | Lo verificado |
> |---|---|
> | C5, backfill | `AT TIME ZONE 'America/Lima'` **movería cada tarea un día atrás**. La app guarda medianoche UTC, así que se convirtió en UTC y sin renombrar la columna. |
> | C1 | En producción `anon` ya no tenía permisos y el registro estaba cerrado. Solo el SQL del repositorio abría el acceso. Se optó por un equipo único, sin `ward_memberships`. |
> | H4 | No hace falta una RPC: con `ward_id` en `tasks`, borrar o restaurar el día es un solo `UPDATE`. |
> | H8 | `REPLICA IDENTITY FULL` no sirve: con RLS, Realtime solo envía la clave primaria en un `DELETE`. Las camas pasaron a borrado lógico. |
> | M2 | La interfaz nunca tuvo una alerta de paciente crítico. |
> | M7 | `"UCI-1"` daba la cama 1, no la 87. |
> | M8 | Se conservó el gesto de trackpad, que ahora solo cuenta si empieza arriba del todo. |
> | §8, bundle | Menos de 95 KB no es alcanzable con este stack: React y el router ya ocupan 92 KB. |

> **Alcance:** Auditoría línea por línea del 100% del repositorio (`src/`, `migrations/`, `schema.sql`, `seed_data.sql`, configs, build y despliegue) ejecutada mediante orquestación de 7 subagentes especializados (Gemini Helium) + verificación estática (`tsc -b`, `eslint`).
> **Restricciones de diseño (`AGENTS.md`):** React 19 + TypeScript 5.9 + Tailwind CSS 4 + Supabase + Vite 7 · `StrictMode` activo · React Context + Custom Hooks (sin Redux/gestores externos) · UI 100% Español · Soft-delete · Aislamiento multi-tenant por `ward_id`.

---

## 1. Diagnóstico Ejecutivo y Línea Base

- **Volumen actual:** ~5,037 LOC totales (21 archivos TS/TSX en `src/` = 4,916 LOC; 9 monolitos >300 LOC concentran el 82% del código).
- **Reducción proyectada (DRY + código muerto):** **~750–850 LOC eliminables (~18–20% de `src/`)** sin perder funcionalidad; los 3 hooks de datos (`1,165 LOC`) colapsan a un motor unificado de `~250 LOC`.
- **Calidad estática actual (`npm run lint`):** **Falla con 34 problemas** (32 errores, 2 warnings): 25 `no-explicit-any`, 3 `no-unused-vars` (`_removed` en `api.ts`), 2 `react-refresh/only-export-components` (`AppContext.tsx`), 1 `react-hooks/set-state-in-effect` (`EvosBhTracker.tsx:28`), 1 `prefer-const` (`useEvosBh.ts:448`), 2 `exhaustive-deps`. `tsc -b` pasa sin errores.
- **Rendimiento actual:** Bundle único sin code-splitting de **616 KB raw / 179 KB gzip** (`dist/assets/index-*.js`, supera límite de 500 KB de Vite); **0** `React.memo`, **0** `React.lazy`, fuente Google Material Symbols completa (~1.5–3 MB) para solo 35 íconos usados; sobre-descarga de **todas las tareas históricas** del servicio en cada lectura de censo.
- **Riesgos descubiertos:** **6 bugs `[CRITICAL]`**, **9 `[HIGH]`**, **8 `[MEDIUM]`**, **5 `[LOW]`** (incluyendo exposición PHI sin autenticación por RLS abierto, truncamiento silencioso a 1,000 filas en PostgREST y desfase horario UTC vs `America/Lima` UTC-5 a partir de las 19:00).
- **Estado actual del árbol Git (`main`):** Cambios locales sin commitear en `.gitignore` (+2L), `src/index.css` (+2L), `src/components/MainLayout.tsx` (+141L pull-to-refresh) y no rastreados `AGENTS.md` y `supabase/.temp/` (riesgo de fuga de metadatos de conexión).

---

## 2. Hallazgos Críticos y Altos (Seguridad PHI, Concurrencia y Pérdida de Datos)

### `[CRITICAL]` — Bloqueantes de Producción Clínica
- **C1 · RLS abierto a `anon` y nulo aislamiento por `ward_id`** (`migrations/02_fix_realtime_and_permissions.sql:27-43`, `schema.sql:47-77`, `migrations/04_add_daily_tracking.sql:42-52`):
  - *Causa:* `tasks` tiene `USING (true)` / `WITH CHECK (true)` en `SELECT/INSERT/UPDATE/DELETE` sin exigir `authenticated`; `patients` añade `FOR SELECT USING (true)` (en Postgres las políticas permisivas se evalúan con `OR`, anulando `schema.sql:54-55`). Ninguna tabla valida `ward_id`.
  - *Impacto:* Con `VITE_SUPABASE_ANON_KEY` pública en el bundle, cualquier cliente no autenticado puede leer todos los pacientes y modificar/borrar tareas de cualquier servicio hospitalario.
  - *Fix:* Eliminar políticas `USING (true)`; crear tabla `ward_memberships(user_id, ward_id, role)` y exigir membresía autenticada en RLS de `patients`, `tasks` y `daily_tracking`.
- **C2 · `tasks_archive` y `system_alerts` sin RLS + RPCs `SECURITY DEFINER` inseguros** (`migrations/05_preventive_system.sql:12-24,35-67,103-111,118-165`, `schema.sql:80-87`):
  - *Causa:* Tablas creadas sin `ENABLE ROW LEVEL SECURITY`; funciones `archive_old_tasks()`, `check_task_health()` y `handle_new_user()` usan `SECURITY DEFINER` sin `SET search_path = public, pg_temp` y con `GRANT EXECUTE TO authenticated`; `v_system_health` carece de `security_invoker = true`.
  - *Fix:* Habilitar RLS (acceso solo `service_role`/admin), fijar `search_path`, revocar `EXECUTE` a `PUBLIC, anon, authenticated` y mover mantenimiento a `pg_cron`.
- **C3 · Condición de carrera al cambiar rápido de Fecha o Servicio (sin `AbortController` ni ID de generación)** (`src/hooks/useRealtimeCensus.ts:34-74`, `src/hooks/useEvosBh.ts:75-121,240-250`):
  - *Causa:* Si la petición del Servicio A / Ayer tarda 1.5s y la del Servicio B / Hoy tarda 200ms, la respuesta tardía sobrescribe `setPatients` y `setTrackingMatrix` sin limpiar estado previo.
  - *Impacto:* El encabezado muestra **"Hoy / Servicio B"** pero las tarjetas renderizan y mutan pacientes de **"Ayer / Servicio A"**.
  - *Fix:* Contador monótono `requestIdRef` + `.abortSignal(controller.signal)` + limpieza inmediata de estado y `setLoading(true)` al cambiar `(wardId, dateStr)`.
- **C4 · Truncamiento silencioso de PostgREST a 1,000 filas oculta tareas clínicas activas de hoy** (`src/services/api.ts:68-72,89`, `src/services/api.ts:274-278,289-298`):
  - *Causa:* `getWardCensus` e `importPendingTasksFromYesterday` descargan **todas** las tareas no borradas de toda la historia del servicio sin filtro `due_date` en SQL y filtran en JS. Como las tareas incompletas nunca se archivan, en ~28 días (30 camas × ~35 tareas/día) se supera el límite `db-max-rows = 1000` de PostgREST (`error: null`).
  - *Impacto:* Las tareas recién creadas en el turno actual desaparecen silenciosamente del dashboard y del reporte de guardia.
  - *Fix:* Filtrar por fecha directamente en PostgreSQL (`.eq('task_date', dateStr)` / `.in('task_date', [yesterdayStr, targetDateStr])`).
- **C5 · Desfase `TIMESTAMPTZ` vs fecha local Perú (`America/Lima`, UTC-5) rompe turnos de 19:00–23:59 y produce borrados falsos** (`schema.sql:35`, `src/services/api.ts:89,148,225-234,290,296,391,418`, `src/hooks/useRealtimeCensus.ts:128-131,200-203`):
  - *Causa:* `tasks.due_date` es `TIMESTAMPTZ`. El cliente extrae fecha con `.substring(0, 10)` (UTC), mientras `formatDateForDB` usa hora local Lima. Entre 19:00 y 23:59 PET ya es mañana en UTC. Además, `deleteTask` (`:391`) y `clearTasksForDate` (`:418`) hacen `.eq('due_date', 'YYYY-MM-DD')` (medianoche exacta UTC).
  - *Impacto:* Tareas con `due_date` no-medianoche (`seed_data.sql`) o `NULL` devuelven **0 filas afectadas con `error: null`** al borrar: la UI muestra `"Tarea borrada"` y la tarea reaparece al refrescar. Tareas sin `due_date` creadas tras las 19:00 saltan al día siguiente.
  - *Fix:* Migrar `tasks.due_date` a columna `task_date DATE NOT NULL` (homologado con `daily_tracking.tracking_date` en `migrations/04:9`), backfill con `AT TIME ZONE 'America/Lima'` y validar filas afectadas (`.select('id')`).
- **C6 · `useEvosBh` destruye su suscripción Realtime bajo React 19 `StrictMode`** (`src/hooks/useEvosBh.ts:253-257,402-407` vs `src/hooks/useRealtimeCensus.ts:70,80-84,285-298`):
  - *Causa:* Nombre de canal estático `realtime:evos-bh:${wardId}:${dateStr}` sin sufijo único ni bandera `isActive`; el `unsubscribe().then(() => removeChannel)` asíncrono del primer montaje mata el canal activo del segundo montaje.
  - *Fix:* Unificar helper Realtime con ID único por montaje y guarda `isActive`.

### `[HIGH]` — Integridad de Datos, Concurrencia y Esquema
- **H1 · Fuga de PHI inter-servicio por WebSocket Realtime** (`src/hooks/useRealtimeCensus.ts:103-265`, `src/hooks/useEvosBh.ts:259-382`): `tasks` se suscribe sin `filter` de servidor y `daily_tracking` solo filtra fecha; los payloads JSON de otros servicios llegan al navegador antes del gatekeeper JS. *Fix:* RLS estricto + denormalizar `ward_id` en `tasks` y `daily_tracking` con `filter: ward_id=eq.${wardId}`.
- **H2 · Clausura obsoleta y rollback de fila completa en `useEvosBh`** (`src/hooks/useEvosBh.ts:145,175,202,231`): `toggleField` y `updateAssignedMd` capturan `current` al click en vez de leer `prev.get(patientId)`; editar `Encargado` (`onBlur`) y pulsar `BH` (`onClick`) pisa un campo, y un error HTTP revierte toda la fila. *Fix:* Actualización funcional por campo y rollback granular `[fieldKey]` con contador de versión en vuelo.
- **H3 · Estado local duplicado `tasksState` en `PatientCard` + rollback de array completo corrompe edición concurrente y Entrega de Guardia** (`src/components/PatientCard.tsx:62,86-88,165-230`, `src/hooks/useOptimisticMutations.ts:234,263`):
  - Cualquier evento Realtime externo dispara `setTasksState(initialTasks)` (`:87`) borrando toggles optimistas en vuelo.
  - Un fallo o `DESHACER` restaura un snapshot viejo de *todas* las tareas de la cama, borrando cambios concurrentes.
  - `toggleTaskOptimistic` no actualiza `patients` del padre (`useRealtimeCensus`); si Realtime tarda o cae, `"Entregar Guardia"` exporta estados obsoletos.
  - *Fix:* Eliminar `tasksState` local en `PatientCard`; elevar mutaciones optimistas al store de `useRealtimeCensus` con rollback por `(taskId, stepIndex)`.
- **H4 · Borrado/restauración masiva en lotes de 50 IDs no es atómica** (`src/services/api.ts:432-476`, `src/components/WardDashboard.tsx:134-159`): Si el lote 2 falla, el lote 1 queda borrado en BD sin devolver IDs para `DESHACER` ni refrescar UI. *Fix:* Reemplazar bucle cliente por RPCs transaccionales en Postgres `clear_tasks_for_date(p_ward_id, p_date)` y `restore_tasks(p_ward_id, p_task_ids uuid[])`.
- **H5 · `importPendingTasksFromYesterday` aborta todo por 1 duplicado + carrera por doble click** (`src/services/api.ts:304-330`, `src/components/WardDashboard.tsx:325-356`): `pendingRawYesterday.some(...)` cancela las 14 tareas restantes si 1 ya existe hoy; el botón no se deshabilita durante la petición, duplicando todo el servicio en doble click. *Fix:* Filtrar duplicados individualmente (`.filter()`), estado `isImporting` en botón e idempotencia/RPC.
- **H6 · Falso negativo clínico en `EvosBhTracker`: ignora `loading` y `error`** (`src/components/EvosBhTracker.tsx:14`, `src/hooks/useEvosBh.ts:473-474`): Si falla la red/sesión, muestra `0/N (0%)` y casillas vacías sin alerta, indistinguible de "ninguna evolución hecha". *Fix:* Renderizar skeleton de carga, banner de error con reintento e indicador de desconexión Realtime.
- **H7 · Deriva crítica de esquema SQL y `UNIQUE(bed_number)` global** (`schema.sql:21` vs `src/services/api.ts:25,36,618`, `WardLobby.tsx:26`): `wards`, `patients.ward_id`, `profiles.ward_id` y `daily_tracking.assigned_md` **no existen en ninguna migración del repo**; `bed_number` es `UNIQUE` global en `schema.sql:21` (impide que dos servicios tengan Cama `"1"`). *Fix:* Consolidar migración base/diff en `supabase/migrations/` con `UNIQUE (ward_id, bed_number)`.
- **H8 · Handler Realtime `DELETE` en `useEvosBh` roto sin `REPLICA IDENTITY FULL`** (`src/hooks/useEvosBh.ts:352-382`): Con `REPLICA IDENTITY DEFAULT`, `payload.old.patient_id` es `undefined` y el filtro `tracking_date=eq.${dateStr}` descarta el evento `DELETE`. *Fix:* `ALTER TABLE ... REPLICA IDENTITY FULL` o conciliar `payload.old.id` contra `recordId` sin filtro de columna en `DELETE`.
- **H9 · `archive_old_tasks()` ignora `due_date IS NULL` y `validate_task_date()` bloquea soft-delete de tareas >1 año** (`migrations/05_preventive_system.sql:44,73-97`): `due_date < NOW() - 30d` evalúa `UNKNOWN` si es `NULL`; el trigger `BEFORE UPDATE` lanza excepción en tareas >1 año incluso al cambiar solo `deleted_at`. *Fix:* `COALESCE(due_date, created_at)` y ejecutar validación solo si `TG_OP = 'INSERT' OR NEW.due_date IS DISTINCT FROM OLD.due_date`.

---

## 3. Bugs Medios y Bajos Verificados (Lógica Clínica y UX)

- **M1 · `handoffGenerator` omite tareas pendientes con `steps: []`** (`src/lib/handoffGenerator.ts:70-72`): `[].some(s => !s.value)` devuelve `false` (no `undefined`), por lo que `?? true` nunca se ejecuta y la tarea incompleta desaparece del reporte `"Solo Pendientes"`. *Fix:* `!t.is_completed && (!t.steps?.length || t.steps.some(s => !s.value))`.
- **M2 · `adaptPatientToCard` destruye el estado `'critical'` del paciente** (`src/services/api.ts:159`, `src/components/PatientCard.tsx:251`): Sobrescribe `patient.status` con `isReady ? 'ready' : 'stable'`, haciendo inalcanzable la alerta visual de paciente crítico o `discharge_ready`. *Fix:* Preservar `patient.status` de BD y separar booleano derivado `isAllTasksCompleted`.
- **M3 · Fuga de servicio activo en PCs compartidas + `"Mantener sesión"` sin implementar** (`src/contexts/AppContext.tsx:29-46,70-98`, `src/pages/Login.tsx:108-115`): `signOut` no limpia `stat_active_ward_id` ni `stat_recent_wards` de `localStorage`; checkbox `remember-me` es decorativo. *Fix:* Limpiar claves de servicio en `SIGNED_OUT`, validar acceso al `ward_id` restaurado y conectar persistencia de sesión.
- **M4 · Ausencia de índices compuestos en rutas calientes** (`schema.sql:19-37`, `migrations/03:18-19`): `idx_tasks_deleted_at` indexa `WHERE deleted_at IS NOT NULL` (opuesto a la consulta caliente `WHERE deleted_at IS NULL`).
- **M5 · `runMaintenanceIfNeeded` usa fecha UTC y estaciones 24/7 no actualizan `"Hoy"` a medianoche** (`src/services/api.ts:646`, `src/components/MainLayout.tsx:13`).
- **M6 · Filtros inteligentes ocultan `admin`, `procedure`, `paperwork`, `supervision`** (`src/components/WardDashboard.tsx:74-98`): El comentario dice que `consults` incluye `'admin'`, pero la línea `:77` solo agrega `'consult'` y las otras 3 categorías carecen de filtro.
- **M7 · Colisión `parseInt` en `handleAddBed`, guardado vacío y doble `UPDATE` al pulsar `Enter`** (`src/components/WardDashboard.tsx:180`, `src/components/PatientCard.tsx:119-156,285,338`): Camas alfanuméricas (`"UCI-1"`) dan `0` → intenta crear cama `"87"` repetida; `Enter` guarda, desmonta el `<input>` y dispara `onBlur` enviando segundo `UPDATE` idéntico; permite guardar `""`.
- **M8 · Pull-to-refresh dispara `window.location.reload()` con scroll inercial de trackpad y filtra timers** (`src/components/MainLayout.tsx:64-132`): `wheelTimeout` y `setTimeout` no se limpian al desmontar; recarga completa borra borradores abiertos, pestaña activa y fecha seleccionada. *Fix:* Restringir PTR a eventos `touch`, limpiar timers y llamar `refresh()`.
- **L1 · `adaptPatientToCard` omite `patient_id` en `PatientTask`** (`src/services/api.ts:141-149`), rompiendo el match `t.patient_id === newTask.patient_id` en `useRealtimeCensus.ts:155` y `useOptimisticMutations.ts:289`.
- **L2 · `EvosBhTracker` retiene `localAssignedMd` obsoleto en inputs con foco al cambiar fecha y no purga camas eliminadas** (`src/components/EvosBhTracker.tsx:27-51`).
- **L3 · Tarjeta estática falsa `"Bed 12 / Desocupada"` renderizada siempre en producción** (`src/components/WardDashboard.tsx:575-579`) + FAB móvil `+` visible dentro de pestaña `EVOS & BH` (`src/components/MainLayout.tsx:446-452`).
- **L4 · `getTaskIcon` tiene `switch` inalcanzable sombreado por `if` previos** (`src/components/PatientCard.tsx:30-45`, devuelve `'image'`/`'stethoscope'` en vez de `'radiology'`/`'person_search'`) + links `href="#"` muertos en `Login.tsx:80,138-142` y `WardLobby.tsx:159-161`.
- **L5 · Diálogos nativos bloqueantes (`window.prompt` / `window.confirm`)** (`src/components/WardDashboard.tsx:127`, `src/components/PatientCard.tsx:160,185,238`) congelan el hilo JS/WebSockets en móviles, y toasts en inglés en `useOptimisticMutations.ts:166,182,220,228,260,264`.

---

## 4. Código Muerto, Activos Obsoletos e Higiene de Dependencias

- **Realidad de `src/services/api.ts`:** Contiene **17 miembros exportados** (no "50+ funciones" como afirman `AGENTS.md:44` y `CLAUDE.md:44`). Los 17 tienen al menos 1 llamador vivo, pero `api.supabase` (`:43`) rompe el encapsulamiento al ser consumido directo desde 7 archivos UI/hooks.
- **Hooks y exports muertos:**
  - `src/hooks/useOptimisticMutations.ts:360-375`: **8 de 9 campos devueltos están muertos** (`createTaskOptimistic`, `replaceTempTaskWithReal`, `isTaskOptimistic`, `hasPendingMutations` —0 usos pese a `AGENTS.md:77`—, `getRealId`, `waitForPendingMutations`, `_pendingMutationsRef`, `_tempIdMapRef`). Solo se usa `toggleTaskOptimistic` (`PatientCard.tsx:111`).
  - `src/lib/dateUtils.ts:35`: `addDays` tiene **0 llamadores** (reimplementado inline en `MainLayout.tsx:286,303` y `api.ts:267`).
  - `src/contexts/AppContext.tsx:10,23,101-110`: `profile` se consulta a Supabase en el arranque (2 veces) y tiene **0 consumidores**.
  - `src/lib/progressUtils.ts:7,50-82`: `ProgressStats.colorClass` nunca se lee (idéntico a `textClass`).
  - `src/components/WardDashboard.tsx:15,20` y `NewTaskSidebar.tsx:44`: `rawPatients` y `setSelectedDate` declarados en `DashboardContextType` sin uso; `patientInitials: 'PT'`/`'EQ'` (`api.ts:157`, `MainLayout.tsx:156`, `WardDashboard.tsx:547`) nunca se renderiza.
  - Exports internos sin importadores externos: `SupabaseTask` (`api.ts:6`), `SupabasePatient` (`api.ts:18`), `AppContextType`/`AppContext` (`AppContext.tsx:7,18`, causa error `react-refresh`), `PatientWithTasks` (`handoffGenerator.ts:4`), `PatientTracking`/`TrackingMatrix`/`TrackingStats` (`useEvosBh.ts:9,21,26`).
- **Archivos, CSS y clases fantasma a eliminar:**
  - Borrar `src/App.css` (42L plantilla Vite sin importar) y `src/assets/react.svg` (4 KB sin referencias).
  - Limpiar en `src/index.css`: `.scrollbar-hide` (`:46-53`), `--color-surface-dark` (`:22`) y `--color-background-dark` (`:25`) (0 usos).
  - Eliminar clases de plugins Tailwind **no instalados** (hoy son no-ops): `form-checkbox` (`WardDashboard.tsx:402,414,423,432`) y `animate-in fade-in slide-in-from-*` (`NewTaskSidebar.tsx:241`, `MainLayout.tsx:464`).
- **Ruido de consola:** **98 llamadas `console.*`** en `src/` (`42 console.log`, `12 warn`, `44 error`), concentradas en `useRealtimeCensus.ts` (18 logs) y `useEvosBh.ts` (15 logs). Eliminar logs de debug y configurar `esbuild.drop: ['console', 'debugger']` en prod salvo logger estructurado de errores.
- **Dependencias (`package.json`):** Las 10 `dependencies` están en uso. En `devDependencies`, migrar a `@tailwindcss/vite` permite desinstalar `@tailwindcss/postcss`, `postcss`, `autoprefixer` y borrar `postcss.config.js`; `@types/node` es prescindible si `vite.config.ts` usa `URL` estándar para alias.
- **Deriva documental:** Unificar `CLAUDE.md` y `AGENTS.md` (hoy duplicados línea por línea con datos falsos: "50+ funciones", steps en español vs `'Ordered'/'Done'/'Reviewed'` en `api.ts:199`, alias `@/` inexistente); archivar o eliminar `docs/EVOS_BH_FRONTEND_HANDOFF.md` (spec pre-implementación desactualizada); actualizar `README.md` (aún dice v1.20 y "Radix/Shadcn").

---

## 5. Consolidación DRY y Abstracciones Parsimoniosas (~750 LOC Ahorrados)

| Patrón Duplicado | Ubicaciones Actuales (`archivo:líneas`) | Abstracción Objetivo | LOC Ahorrados |
|---|---|---|---|
| Join `patients!inner(ward_id)` + strip `patients` | `api.ts:68-84, 274-286, 414-424, 541-556` | `stripJoinedPatient<T>()` en `services/_shared.ts` (o columna `ward_id` directa) | ~35 |
| Lotes `.in('id', chunk)` de 50 IDs | `api.ts:432-448, 460-475` | RPC atómico en SQL + fallback `batchByIds(50)` en `services/_shared.ts` | ~25 |
| `if (error) { console.error; throw }` (×16) + `!wardId` (×4) | `api.ts:51..629` | `assertNoError(error, ctx)` y `requireWardId(wardId, ctx)` | ~60 |
| Polyfill `[Consult]`/`[Paperwork]`/`[Supervision]` + plantillas `steps` | `api.ts:121-130, 196-223, 364-370`, `useOptimisticMutations.ts:110-116` | Migrar enum en BD + `TASK_META` y `buildInitialSteps()` en `lib/taskMeta.ts` | ~45 |
| `UPSERT` de `daily_tracking` | `api.ts:579-601, 613-631` | `upsertDailyTracking(patientId, dateStr, patch)` en `services/tracking.ts` | ~22 |
| Slicing de fecha `due_date ?? created_at` (×6) + `isToday` (×4) + `addDays` (×3) | `api.ts:89,148,251,267,290,296`, `useRealtimeCensus.ts:128,200`, `MainLayout.tsx:138,286,303`, `WardDashboard.tsx:31`, `NewTaskSidebar.tsx:56` | Centralizar `isToday`, `addDays`, `formatDateForDB`, `formatDateForUI` en `lib/dateUtils.ts` | ~45 |
| Motor Realtime + gatekeeper + estado optimista | `useRealtimeCensus.ts` (308L), `useEvosBh.ts` (481L), `useOptimisticMutations.ts` (376L) | Hook base `useRealtimeChannel` (`lib/realtime.ts`) + reducción de hooks de dominio | ~320 |
| Anillo SVG `CircularProgress` (×5) + tarjetas EVOS/BH (×4) | `EvosBhTracker.tsx:71-122, 245-314`, `WardDashboard.tsx:229-271` | `<CircularProgress />` (`ui/CircularProgress.tsx`) + `<TrackingStatCard />` | ~135 |
| Menús flotantes con backdrop (×4) + KPI cards (×3) | `MainLayout.tsx:228-248, 327-367`, `WardDashboard.tsx:274-311, 385-438, 452-480` | `<DropdownMenu />` (`ui/DropdownMenu.tsx`) + `<KpiCard />` | ~70 |
| Edición inline con rollback + toast `DESHACER` | `PatientCard.tsx:119-231`, `WardDashboard.tsx:137-155` | `<InlineEditableText />` + `toastUndoDelete()` en `lib/toastUtils.ts` | ~70 |
| Listeners Auth triplicados + Spinners (×3) + Header/Footer Auth (×2) | `AppContext.tsx:122`, `ProtectedRoute.tsx:9-33`, `MainLayout.tsx:164-179`, `Login.tsx:43,136`, `WardLobby.tsx:61,157` | Consumir solo `useAppContext()` + `<Spinner />`, `<BrandHeader />`, `<AuthFooter />` | ~65 |

---

## 6. Modernización del Stack y Deuda Legacy (v1 → v2)

- **PostgreSQL `task_type` nativo:** `ALTER TYPE task_type ADD VALUE` para `'consult'`, `'paperwork'`, `'supervision'`, migración SQL limpiando prefijos `[Consult]`/`[Paperwork]`/`[Supervision]` en `tasks.description` y retiro definitivo del codec polyfill.
- **Unificación de modelo de dominio (fin del dual-shape `as any`):** Eliminar `PatientCardProps` duplicado (`src/types.ts:41-55` vs `PatientCard.tsx:10-22`) y `rawPatients`. Usar un único `CensusPatient` tipado desde `useRealtimeCensus` hasta `WardDashboard`, `PatientCard`, `EvosBhTracker`, `NewTaskSidebar` y `handoffGenerator` (cero `bed_number || bedNumber` ni `id || patientId`).
- **React 19.2:**
  - Eliminar anotaciones `React.FC` en los 10 componentes; usar `<AppContext value={memoValue}>` y `use(AppContext)` separando `context` de `Provider` para cumplir `react-refresh/only-export-components`.
  - Eliminar `useEffect` que copian props a estado en `PatientCard.tsx:86-102` y el `setState` síncrono en `EvosBhTracker.tsx:28` (usar overrides locales dispersos `Record<patientId, draftString>` sobre el valor de servidor).
  - Reemplazar `useEffect` copiadores de refs (`useRealtimeCensus.ts:26-32`, `useEvosBh.ts:61-67`) por `useEffectEvent` de React 19.2.
  - Migrar `Login.tsx` a `react-hook-form` + `zod` (ya instalados) o `<form action>` + `useActionState`, y reemplazar `window.confirm`/`window.prompt` por `<dialog>` nativo accesible.
- **Tailwind CSS 4.1:**
  - Migrar `vite.config.ts` a `@tailwindcss/vite`; eliminar `postcss.config.js`.
  - Unificar colores hex dispersos y divergentes (`#30889E`, `#287488` en `Login.tsx`/`MainLayout.tsx`/`WardLobby.tsx` y `#2985a3` literal en `EvosBhTracker.tsx`) sobre tokens `@theme` (`bg-primary`, `hover:bg-primary-hover`, `text-primary`).
  - Eliminar `<style>select { padding-left: ... !important; }</style>` global en `WardLobby.tsx:118` (reemplazar por `cn()`).
- **React Router 7.12:** Adoptar `createBrowserRouter` con `errorElement` clínico; promover la pestaña `evos` de `useState` local (`MainLayout.tsx:15`) a ruta hija `/evos` para deep-linking, historial y ocultamiento limpio del sidebar/FAB de tareas.
- **Supabase JS v2.90 + TypeScript 5.9:** Generar tipos oficiales (`supabase gen types typescript > src/types/database.ts`), tipar `createClient<Database>()`, activar `"noUncheckedIndexedAccess": true` en `tsconfig.app.json` y eliminar las 25 ocurrencias de `any`.

---

## 7. Nueva Arquitectura Modular Propuesta (~5k LOC, Parsimoniosa)

Configurar alias `@/* -> ./src/*` en `tsconfig.app.json` y `vite.config.ts` (sin barrel files `index.ts` para preservar tree-shaking) y bloquear fronteras con ESLint `no-restricted-imports` (**solo `src/services/*` puede importar `supabase`**):

```text
src/
├── app/
│   ├── App.tsx                  # createBrowserRouter (/login, /, /evos) + ErrorBoundary + Toaster
│   ├── AppContext.tsx           # Provider memoizado (solo auth session/user + activeWard/recentWards)
│   ├── useAppContext.ts         # Hook separado (corrige Fast Refresh)
│   └── ProtectedRoute.tsx       # Lee useAppContext() (0 llamadas extra a Supabase)
├── services/                    # ÚNICA capa con acceso a supabaseClient
│   ├── supabase.ts              # createClient<Database>() + validación de env
│   ├── _shared.ts               # assertNoError, requireWardId, stripJoinedPatient
│   ├── auth.ts                  # signIn, signOut (limpia localStorage de ward), session helpers
│   ├── wards.ts                 # listWards, verifyWardAccess
│   ├── patients.ts              # getWardCensus (Promise.all + filtro fecha SQL), CRUD camas
│   ├── tasks.ts                 # mapTaskRow, CRUD tareas, RPCs clear/restore, carry-over ayer
│   └── tracking.ts              # fetchDailyTracking, upsertDailyTracking
├── features/
│   ├── census/
│   │   ├── useRealtimeCensus.ts # Store canónico CensusPatient[] + caché por fecha + mutaciones optimistas
│   │   ├── useCensusFilters.ts  # Estado y predicados memoizados para las 7 categorías
│   │   ├── WardDashboard.tsx    # Composición limpia (<180 LOC)
│   │   ├── CensusStatsGrid.tsx  # Progreso global + KPIs en 1 solo paso useMemo
│   │   ├── CensusToolbar.tsx    # Importar, Filtros, Entrega Guardia, Modo Edición, Borrar Todo
│   │   ├── PatientCard.tsx      # React.memo + edición inline cama/diagnóstico (<200 LOC)
│   │   ├── TaskRow.tsx          # React.memo por tarea + steps + edición inline descripción
│   │   ├── NewTaskSidebar.tsx   # Formulario RHF+Zod + confirmación de fecha distinta a Hoy
│   │   └── handoffGenerator.ts  # Tipado estricto sobre CensusPatient[]
│   ├── evos-bh/
│   │   ├── useEvosBh.ts         # Canal StrictMode-safe + rollback granular por campo
│   │   ├── EvosBhTracker.tsx    # Tabla + estados loading/error + drafts sin setState-in-effect
│   │   └── TrackingStatCard.tsx # Tarjeta reutilizable móvil/desktop con CircularProgress
│   └── ward/
│       └── WardLobby.tsx        # Selector multi-tenant sin <style> global ni supabase directo
├── layout/
│   ├── MainLayout.tsx           # Shell, navegación de fechas, tabs por ruta, Outlet tipado
│   ├── HeaderBar.tsx            # Marca, badge de servicio, menú ajustes
│   └── usePullToRefresh.ts      # Touch-only PTR con DOM ref (0 re-renders a 60fps, llama refresh())
├── pages/
│   └── Login.tsx                # RHF + Zod + services/auth.ts
├── ui/                          # Primitivas clínicas sin lógica de negocio
│   ├── CircularProgress.tsx
│   ├── DropdownMenu.tsx
│   ├── ConfirmDialog.tsx
│   ├── InlineEditableText.tsx
│   ├── Spinner.tsx
│   └── AuthShell.tsx            # BrandHeader + AuthFooter
├── lib/
│   ├── dateUtils.ts             # Zonas horarias seguras (YYYY-MM-DD local), isToday, addDays
│   ├── progressUtils.ts         # Tabla de umbrales sin campos redundantes
│   ├── taskMeta.ts              # Única fuente: categorías, íconos Material, emojis, steps iniciales
│   ├── realtime.ts              # createScopedChannel (uniqueId + isActive + cleanup seguro)
│   ├── toastUtils.ts            # toastUndoDelete en español
│   └── cn.ts
└── types/
    ├── database.ts              # Autogenerado por Supabase CLI
    └── domain.ts                # Tipos canónicos de aplicación
```

---

## 8. Optimización de Rendimiento (Red, Renderizado y Bundle)

- **Red y Consultas Supabase:**
  - **Filtro server-side + `Promise.all` en `getWardCensus`** (`api.ts:57-72`): Ejecutar `patients` y `tasks` (`WHERE task_date = dateStr AND deleted_at IS NULL`) en paralelo con columnas explícitas → reduce payload >90% (de ~2 MB histórico a ~15 KB) y latencia ~45%.
  - **Arranque sin cascada Auth:** Eliminar `getSession()`/`onAuthStateChange()` duplicados en `ProtectedRoute.tsx`, `auth.getUser()` en `MainLayout.tsx:167`, doble disparo de `INITIAL_SESSION` en `AppContext.tsx:122-129` y fetch inútil de `profiles` → de 5 requests Auth/DB al inicio a **1**.
  - **Caché en memoria `Map<`${wardId}:${dateStr}`, CensusPatient[]>` (stale-while-revalidate):** Navegación `Hoy ↔ Ayer` instantánea (0ms visual) y eliminación de `refresh()` manuales tras mutaciones que ya llegan por Realtime.
- **Renderizado React (Censo de 30 camas / ~180 tareas):**
  - **Aislar click de step a 1 tarjeta:** Eliminar `JSON.parse(JSON.stringify)` (`useOptimisticMutations.ts:234`), ignorar self-echo sin cambios reales en `useRealtimeCensus.ts:227-238` (comparación de igualdad como en `useEvosBh.ts:332`), estabilizar callbacks con `useCallback` y envolver `PatientCard` y `TaskRow` en `React.memo`.
  - **Eliminar trabajo O(N×M) por render en `WardDashboard`:** Consolidar los 4 `flatMap` (`WardDashboard.tsx:57,279,292,305`) en un solo `useMemo`; cortocircuitar `getFilteredTaskIds` (`:516`) cuando `activeFilterCount === 0`; pre-ordenar tareas al adaptar/mutar en vez de `new Date()` dentro del JSX (`PatientCard.tsx:370`).
  - **Pull-to-Refresh a 0 re-renders:** Mutar `style.transform` vía `ref` directo en `touchmove` en lugar de `setPtrDistance` (`MainLayout.tsx:53`).
- **Bundle y Activos Críticos:**
  - **Code-splitting (`React.lazy`):** Cargar diferido `Login`, `WardLobby`, `EvosBhTracker` y `NewTaskSidebar` (aislando `react-hook-form` + `zod`) + `manualChunks` (`vendor-supabase`, `vendor-react`) → baja JS inicial de **179 KB gzip a <95 KB gzip**.
  - **Subsetting de Material Symbols (`index.html:16`):** Añadir `<link rel="preconnect">` a `fonts.googleapis.com` / `fonts.gstatic.com` y parámetro `&icon_names=...` con los 35 glifos exactos usados → reduce descarga de fuente en **>95%** (~2 MB → ~40 KB).

---

## 9. Más Allá del Código: Supabase, Vercel, PWA y CI/CD

### 9.1 Supabase & PostgreSQL
- **Flujo oficial Supabase CLI:** Inicializar `supabase/config.toml`, consolidar `schema.sql` + `migrations/01..05` + objetos faltantes (`wards`, `ward_id`, `assigned_md`, `ward_memberships`) en `supabase/migrations/<timestamp>_*.sql`, corregir `seed_data.sql` con `ward_id` y agregar script `"db:types": "supabase gen types typescript --linked > src/types/database.ts"`.
- **Índices compuestos y Realtime:**
  - `CREATE INDEX idx_patients_ward_bed ON public.patients (ward_id, bed_number);` + `UNIQUE (ward_id, bed_number)`.
  - Denormalizar `ward_id` (con trigger/FK desde `patients`) en `tasks` y `daily_tracking` + `CREATE INDEX idx_tasks_ward_date_active ON public.tasks (ward_id, task_date) WHERE deleted_at IS NULL;`.
  - `ALTER TABLE public.patients, public.tasks, public.daily_tracking REPLICA IDENTITY FULL;` para payloads `DELETE`/`UPDATE` completos en Realtime.
- **Mantenimiento server-side (`pg_cron`):** Programar `cron.schedule('stat-daily-hygiene', '0 8 * * *', $$SELECT public.archive_old_tasks(); SELECT public.check_task_health();$$)` (03:00 PET / 08:00 UTC) y eliminar `api.runMaintenanceIfNeeded()` de los navegadores clientes.

### 9.2 Vercel (`vercel.json`) y Seguridad HTTP
- Cambiar rewrite SPA a `"destination": "/index.html"`.
- Añadir cabeceras de seguridad de grado clínico: `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()` y `Content-Security-Policy` restringido a `'self'`, `https://*.supabase.co`, `wss://*.supabase.co` y `fonts.googleapis.com`/`fonts.gstatic.com`.
- Configurar `Cache-Control: public, max-age=31536000, immutable` en `/assets/(.*)` y `Cache-Control: no-cache, no-store, must-revalidate` en `/index.html` y `/manifest.json`.
- Validar `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` en `vite.config.ts` durante el build para fallar el deploy en Vercel en vez de servir pantalla blanca en producción.

### 9.3 PWA, HTML y Resiliencia en Wi-Fi Hospitalario
- `index.html`: Cambiar `lang="en"` → `lang="es-PE"`, añadir `<meta name="theme-color" content="#2985a3">` y `<meta name="mobile-web-app-capable" content="yes">`.
- `public/manifest.json`: Generar íconos dedicados `192x192` y `512x512` (separando `purpose: "any"` y `"maskable"` en vez de un solo PNG de `1563x1563`), fijar `"theme_color": "#2985a3"` y `"lang": "es-PE"`.
- Integrar `vite-plugin-pwa` (Workbox) para cachear App Shell, assets estáticos y fuentes offline en zonas hospitalarias sin cobertura, mostrando toast en español al detectar nueva versión.

### 9.4 Higiene Git, Testing (Vitest) y GitHub Actions CI
- **Urgente en `.gitignore`:** Añadir `supabase/.temp/` antes de cualquier `git add` (evita subir `pooler-url` y `linked-project.json`).
- **Suite mínima Vitest (~200 LOC, alto ROI):** 5 archivos de test puros sin DOM pesado cubriendo: (1) `dateUtils` en bordes 19:00–23:59 UTC-5, (2) `progressUtils` umbrales, (3) `handoffGenerator` (`steps: []`, orden numérico de camas, prioridades), (4) reducers optimistas/Realtime y (5) deduplicación de carry-over.
- **Pipeline `.github/workflows/ci.yml`:** Ejecutar en cada push/PR `npm ci` → `npm run lint` (0 errores/warnings) → `npx tsc -b` → `npx vitest run` → `npm run build`.

---

## 10. Hoja de Ruta de Ejecución (6 Fases Atómicas)

1. **Fase 1 — Blindaje de BD, Seguridad RLS e Higiene Git:** Ignorar `supabase/.temp/`; formalizar `supabase/migrations/`; corregir RLS multi-tenant (`C1`, `C2`, `H1`); migrar `due_date` → `task_date DATE` + enum `task_type` completo + `UNIQUE(ward_id, bed_number)` + índices + `REPLICA IDENTITY FULL` + `pg_cron` + RPCs atómicos `clear/restore` (`C4`, `C5`, `H4`, `H7–H9`, `M4`). *Verificación:* `supabase db reset` limpio + tests RLS `anon` denegados.
2. **Fase 2 — Tipos Generados, Limpieza de Código Muerto y Configuración Base:** Generar `types/database.ts`; activar `@/*` alias y `@tailwindcss/vite`; borrar `App.css`, `react.svg`, exports muertos y tarjeta `"Bed 12"`; corregir los 34 errores ESLint (`0 any`). *Verificación:* `npm run lint && npm run build` con 0 errores.
3. **Fase 3 — Partición de `api.ts` en `src/services/*` y Regla de Fronteras:** Dividir `api.ts` en servicios por dominio, eliminar `api.supabase`, aplicar `Promise.all` + filtro SQL por fecha y deduplicar arranque Auth (`AppContext`/`ProtectedRoute`/`MainLayout`). *Verificación:* ESLint `no-restricted-imports` activo + 1 sola request Auth al boot.
4. **Fase 4 — Unificación de Estado Realtime/Optimista y Corrección de Carreras:** Crear `lib/realtime.ts` (StrictMode-safe `C6`), `requestIdRef` + `AbortController` (`C3`), elevar estado optimista de tareas fuera de `PatientCard` (`H3`), rollback por campo en `useEvosBh` (`H2`), estados `loading/error` en `EvosBhTracker` (`H6`) y fixes `H5`, `M1–M3`, `M5–M8`. *Verificación:* Suite Vitest verde.
5. **Fase 5 — Refactorización Modular de UI, Primitivas y Rendimiento:** Extraer primitivas `src/ui/*` (~750 LOC menos), aplicar `React.memo`, `React.lazy`, ruta `/evos`, tokens `@theme`, diálogos `<dialog>`, PTR por `ref` y subset de Material Symbols (`&icon_names=`). *Verificación:* Bundle inicial <95 KB gzip y 1 solo `PatientCard` re-renderizado por toggle en React Profiler.
6. **Fase 6 — Vercel Hardening, PWA Offline y CI/CD:** Actualizar `vercel.json` (headers CSP/HSTS/Cache), `manifest.json` + `vite-plugin-pwa`, `CLAUDE.md`/`AGENTS.md`/`README.md` sincronizados y `.github/workflows/ci.yml`. *Verificación:* Lighthouse PWA/Best-Practices >95 y CI en verde.
