-- Separate file: Postgres cannot use a new enum value in the transaction that adds it.
alter type public.task_type add value if not exists 'consult';
alter type public.task_type add value if not exists 'paperwork';
alter type public.task_type add value if not exists 'supervision';
