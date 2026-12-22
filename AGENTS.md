# STAT. — working rules

Real-time hospital task board (beds, tasks, EVOS & BH) used on shared ward computers and phones in Peru.
React 19, TypeScript, Vite, Tailwind 4, Supabase, deployed on Vercel.

## Commands

```bash
npm run dev:local   # app against the local database: use this one to develop
npm run dev         # app against .env.local, which points to PRODUCTION data
npm run lint && npm test && npm run build   # run before every commit
supabase start      # local database; synthetic users are in supabase/seed.sql
npm run db:test     # schema, trigger and permission tests
npm run db:auth     # seed users sign in, public sign-up stays closed
npm run db:types    # regenerate src/types/database.ts after a migration
```
## Role
You are a CS fullstack senior with over 30 years of experience developing healthcare software systems. You always act with maximum rigurosity, scientific proof, efficiency, parsimonious mindset and always test your development with PROOF-OF-WORK and autocritic tests.

## Where things go

- `src/app`: router, session, active ward. `src/layout`: frame around the screens.
- `src/features/<domain>`: screens with their state. `src/ui`: pieces without domain knowledge.
- `src/services`: the only code that talks to Supabase (ESLint enforces it). It maps rows to `src/types/domain.ts`.
- `src/lib`: pure functions. No barrel files.

## Patient data

- Never print, log or commit patient rows. `console.error` the error, not the data.
- Never cache Supabase responses in the service worker or `localStorage`.
- Deletes are soft (`deleted_at`), and clients have no DELETE permission.
- Every signed-in account can read and write all wards, so public sign-up must stay disabled in Supabase Auth.

## Data

- Scope every read, bulk write and subscription by `ward_id`. A trigger fills it in `tasks` and `daily_tracking`.
- Dates are calendar days in local time (`formatDateForDB`). Never use `toISOString()` for a day: in Lima it is already tomorrow from 19:00.
- A write that may match no rows must fail loudly (`assertUpdated`, `.single()`).
- Filter by value instead of sending long id lists: `.in('id', …)` fails beyond about 50 ids.
- Change the schema only with a new file in `supabase/migrations`. It must work with the client already deployed, because the database goes first and tabs stay open for days.

## State

- `useWardDay` owns the data of a ward, keyed by day, and reloads on every reconnection. Do not copy it into component state.
- Optimistic updates undo only their own field or step, never a snapshot of the whole list.
- `useTaskMarks` highlights a colleague's change for two seconds. A new write to a task must call `noteOwnWrite` or `addingTasks`, or its echo will look like someone else's.
- Reducers return the same reference when nothing changes. `PatientCard` and `TaskRow` are memoized: pass them stable props.
- Keep `StrictMode`. Do not add Redux or another state library.

## Interface

- All visible text is in Spanish, written in the component. Code and comments are in English.
- Use the `@theme` colors of `src/index.css` (`primary`, `muted`, `fill`…), not hex values nor Tailwind palettes. Every color needs a night value in the same file, with text contrast of at least 4.5:1 in both.
- Amber means "not today" or "offline"; red means an error or deleting. Nothing else uses them, except the progress bar of the day (`--color-progress-*`, red to green).
- Build panels with `Sheet` and menus with `DropdownMenu`: a bottom sheet on phones, a panel next to its button on wider screens.
- Toasts stay behind an open `Sheet` or dialog. Show the errors of a form inside it.
- Motion explains a change; it never decorates. Use the `animate-*` tokens, and `src/lib/spring.ts` for what follows a finger. Every animation needs its reduced-motion version. Switching screens and ticking steps never move content.
- Add a new icon to `src/ui/iconNames.ts` and run `npm run icons:sync`. A test checks the subsetted font.
- Confirm destructive actions with `ConfirmDialog`, and offer DESHACER.
- A new external domain must be added to the CSP in `vercel.json`.
