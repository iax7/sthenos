-- Pin the trigger function's search_path: db lint flags it as mutable, and an empty
-- search_path plus pg_catalog-qualified calls leaves nothing for a caller to redirect.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = pg_catalog.now();
  return new;
end;
$$;
