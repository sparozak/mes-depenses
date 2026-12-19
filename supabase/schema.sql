-- Schéma PostgreSQL pour Supabase. À exécuter une fois dans SQL Editor.
-- Chaque ligne appartient à un utilisateur ; la sécurité au niveau des lignes (RLS)
-- garantit que personne ne lit ni ne modifie les données d'un autre.

create table if not exists public.categories (
  id text not null,
  user_id uuid not null references auth.users on delete cascade default auth.uid(),
  name text not null check (char_length(name) between 1 and 40),
  color int not null default 0,
  budget bigint not null default 0 check (budget >= 0),
  position int not null default 0,
  updated_at bigint not null,
  deleted boolean not null default false,
  primary key (user_id, id)
);

create table if not exists public.expenses (
  id text not null,
  user_id uuid not null references auth.users on delete cascade default auth.uid(),
  amount bigint not null check (amount > 0),
  date date not null,
  category_id text not null,
  payment text not null,
  kind text not null check (kind in ('essentiel', 'plaisir')),
  description text not null default '',
  merchant text not null default '',
  recurrence text not null default 'none' check (recurrence in ('none', 'daily', 'weekly', 'monthly')),
  series text not null,
  tags text[] not null default '{}',
  demo boolean not null default false,
  created_at bigint not null,
  updated_at bigint not null,
  deleted boolean not null default false,
  primary key (user_id, id)
);
create index if not exists expenses_user_updated on public.expenses (user_id, updated_at);
create index if not exists expenses_user_date on public.expenses (user_id, date);

create table if not exists public.settings (
  user_id uuid primary key references auth.users on delete cascade default auth.uid(),
  budget bigint not null default 0,
  pay_day int not null default 25 check (pay_day between 1 and 31),
  paydays jsonb not null default '{}',
  updated_at bigint not null
);

alter table public.categories enable row level security;
alter table public.expenses enable row level security;
alter table public.settings enable row level security;

do $$
declare t text;
begin
  foreach t in array array['categories', 'expenses', 'settings'] loop
    execute format('drop policy if exists own_rows on public.%I', t);
    execute format(
      'create policy own_rows on public.%I for all to authenticated
         using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
  end loop;
end $$;
