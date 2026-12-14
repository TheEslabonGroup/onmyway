-- route aware booking schema
--
-- Who can see what:
--   regulars      anyone: weekday, slot, neighborhood. No names, no addresses.
--   bookings      only a signed in shop owner. A visitor can add a request and never read one back.
--   shop_owners   each owner reads only their own row.
--   taken_slots() anyone: day, slot and neighborhood of live bookings, nothing personal.

create schema if not exists private;

-- Neighborhoods are fixed for the sample town; the app's config holds their map positions.
create domain public.zone_id as text check (value in (
  'old-mill', 'riverside', 'juniper-park', 'fairgrounds', 'heron-flats', 'quarry-hill',
  'lantern-row', 'birchwood', 'north-commons', 'kettle-lake', 'sawyer-heights', 'orchard-gate'
));

-- Standing appointments: the van's route before anyone books.
create table public.regulars (
  id bigint generated always as identity primary key,
  weekday smallint not null check (weekday between 1 and 7),
  slot smallint not null check (slot between 0 and 4),
  zone public.zone_id not null,
  every smallint not null default 1 check (every in (1, 2)),
  anchor date not null,
  unique (weekday, slot, anchor)
);
alter table public.regulars enable row level security;
create policy "regulars_public_read" on public.regulars for select to anon, authenticated using (true);
grant select on public.regulars to anon, authenticated;

-- The people allowed to see bookings. Rows are added by the shop with `db query`, never by the app.
create table public.shop_owners (
  user_id text primary key,
  added_at timestamptz not null default now()
);
alter table public.shop_owners enable row level security;
create policy "owners_read_self" on public.shop_owners for select to authenticated
  using ((select auth.uid()) = user_id);
grant select on public.shop_owners to authenticated;

create function private.is_owner() returns boolean language sql stable security definer set search_path = ''
  as $$ select exists (select 1 from public.shop_owners where user_id = (select auth.uid())) $$;
revoke execute on function private.is_owner() from public;
grant usage on schema private to anon, authenticated;
grant execute on function private.is_owner() to authenticated;

create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  day date not null,
  slot smallint not null check (slot between 0 and 4),
  zone public.zone_id not null,
  service_id text not null check (service_id in ('full', 'bath', 'puppy')),
  price_cents integer not null check (price_cents between 1000 and 50000),
  on_the_way boolean not null default false,
  detour_minutes smallint not null default 0 check (detour_minutes between 0 and 240),
  saved_minutes smallint not null default 0 check (saved_minutes between 0 and 240),
  customer_name text not null check (char_length(customer_name) between 1 and 80),
  contact text not null check (char_length(contact) between 5 and 120),
  street text not null check (char_length(street) between 3 and 160),
  dog_name text not null check (char_length(dog_name) between 1 and 60),
  notes text not null default '' check (char_length(notes) <= 600),
  status text not null default 'requested' check (status in ('requested', 'confirmed', 'declined'))
);
-- One van, one dog at a time. A declined request frees its slot.
create unique index bookings_one_per_slot on public.bookings (day, slot) where status <> 'declined';
create index bookings_day_idx on public.bookings (day);
alter table public.bookings enable row level security;

-- A visitor may request a slot from tomorrow on, inside the booking window, and only as a request.
create policy "visitors_request" on public.bookings for insert to anon, authenticated
  with check (status = 'requested' and day > current_date and day <= current_date + 30);
create policy "owners_read" on public.bookings for select to authenticated using ((select private.is_owner()));
create policy "owners_update" on public.bookings for update to authenticated
  using ((select private.is_owner())) with check ((select private.is_owner()));
grant insert (day, slot, zone, service_id, price_cents, on_the_way, detour_minutes, saved_minutes,
  customer_name, contact, street, dog_name, notes) on public.bookings to anon, authenticated;
grant select on public.bookings to authenticated;
grant update (status) on public.bookings to authenticated;

-- A request may not land on a regular's slot.
create function private.refuse_regular_slot() returns trigger language plpgsql set search_path = ''
as $$
begin
  if exists (
    select 1 from public.regulars r
    where r.weekday = extract(isodow from new.day)
      and r.slot = new.slot
      and mod(mod((new.day - r.anchor) / 7, r.every) + r.every, r.every) = 0
  ) then
    raise exception 'slot held by a regular' using errcode = '23505';
  end if;
  return new;
end $$;
create trigger bookings_not_on_regulars before insert on public.bookings
  for each row execute function private.refuse_regular_slot();

-- What the public booking page plans around: where the van already is, and when. Nothing personal.
create function public.taken_slots(from_day date, to_day date)
returns table (day date, slot smallint, zone text)
language sql stable security definer set search_path = ''
as $$
  select b.day, b.slot, b.zone::text from public.bookings b
  where b.status <> 'declined' and b.day between from_day and least(to_day, from_day + 45)
  order by b.day, b.slot
$$;
revoke execute on function public.taken_slots(date, date) from public;
grant execute on function public.taken_slots(date, date) to anon, authenticated;

-- The sample shop's regulars, row for row with src/config/regulars.ts.
insert into public.regulars (weekday, slot, zone, every, anchor) values
  (1, 0, 'old-mill', 1, '2026-12-14'),
  (1, 2, 'riverside', 2, '2026-12-14'),
  (1, 3, 'juniper-park', 1, '2026-12-14'),
  (2, 1, 'kettle-lake', 1, '2026-12-15'),
  (2, 3, 'orchard-gate', 2, '2026-12-15'),
  (3, 0, 'heron-flats', 1, '2026-12-16'),
  (3, 2, 'quarry-hill', 1, '2026-12-16'),
  (3, 4, 'fairgrounds', 2, '2026-12-23'),
  (4, 1, 'sawyer-heights', 1, '2026-12-17'),
  (4, 3, 'north-commons', 2, '2026-12-17'),
  (5, 0, 'birchwood', 1, '2026-12-18'),
  (5, 2, 'fairgrounds', 1, '2026-12-18'),
  (5, 4, 'orchard-gate', 2, '2026-12-25'),
  (6, 1, 'riverside', 1, '2026-12-19'),
  (6, 2, 'heron-flats', 2, '2026-12-19');
