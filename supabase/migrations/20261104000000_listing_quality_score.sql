-- Etapa 3 del ranking de catálogo: calidad visual real por prenda.
-- "Recomendados" no tenía forma de distinguir una foto linda (prenda puesta,
-- buena luz) de una fea (prenda arrugada sobre una mesa) — isSparse() solo
-- miraba cantidad de fotos/descripción/marca. quality_score lo pone una IA
-- mirando la foto principal (src/lib/listingQuality.ts), en segundo plano.
--
-- - quality_score: 1-5, null = todavía sin evaluar (o la IA no pudo).
-- - quality_scored_at: cuándo se intentó evaluar — null = pendiente. Se
--   marca aunque falle, para no reintentar en cada visita a la home.
-- - low_quality: columna generada (nota 1-2) para poder ordenar por ella en
--   la base — PostgREST no ordena por expresiones. Así las feas van al final
--   del pool de "Recomendados" de forma estable entre páginas.
-- - home_boosted: override manual de la admin ("Subir al inicio"),
--   contraparte de seller_deprioritized ("Mandar al final").
alter table public.listings add column if not exists quality_score smallint check (quality_score between 1 and 5);
alter table public.listings add column if not exists quality_reason text;
alter table public.listings add column if not exists quality_scored_at timestamptz;
alter table public.listings add column if not exists low_quality boolean generated always as (coalesce(quality_score, 3) <= 2) stored;
alter table public.listings add column if not exists home_boosted boolean not null default false;

create index if not exists listings_quality_pending_idx on public.listings (created_at desc)
  where quality_scored_at is null and status = 'active';

-- La vendedora edita sus prendas directo desde el navegador (RLS de UPDATE
-- sobre su propia fila), así que sin esto podría ponerse quality_score = 5 o
-- home_boosted = true ella misma. Solo service_role (admin / IA) cambia
-- estas columnas. Además, si cambia la foto principal, la nota anterior ya
-- no vale — se vuelve a evaluar.
create or replace function public.protect_listing_ranking_columns()
returns trigger
language plpgsql
as $$
begin
  if coalesce(auth.jwt() ->> 'role', '') in ('authenticated', 'anon') then
    if tg_op = 'INSERT' then
      new.quality_score := null;
      new.quality_reason := null;
      new.quality_scored_at := null;
      new.home_boosted := false;
    else
      new.quality_score := old.quality_score;
      new.quality_reason := old.quality_reason;
      new.quality_scored_at := old.quality_scored_at;
      new.home_boosted := old.home_boosted;
    end if;
  end if;

  if tg_op = 'UPDATE' and new.photos[1] is distinct from old.photos[1] then
    new.quality_score := null;
    new.quality_reason := null;
    new.quality_scored_at := null;
  end if;

  return new;
end;
$$;

drop trigger if exists listings_protect_ranking_columns on public.listings;
create trigger listings_protect_ranking_columns
  before insert or update on public.listings
  for each row execute function public.protect_listing_ranking_columns();
