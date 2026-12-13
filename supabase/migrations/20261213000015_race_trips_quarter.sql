-- Sistem 180 features: goal race on the calendar, travel mode and the quarterly report.
--   client_races     a race or event the client is preparing for (half marathon, HYROX ...)
--   client_trips     business trips and travel, so the app and the coaches know when she is away
--   quarter_reviews  the coaches' comment and goals for one 91-day quarter of the client's programme
-- Clients manage their own races and trips. Quarter reviews are written by coaches and read by the client.

begin;

create table public.client_races (
  id            uuid primary key default gen_random_uuid(),
  client_id     uuid not null references public.clients(id) on delete cascade,
  name          text not null check (char_length(btrim(name)) between 1 and 120),
  race_on       date not null,
  kind          text not null default 'run' check (kind in ('run', 'hyrox', 'other')),
  distance_m    int check (distance_m is null or distance_m between 100 and 400000),
  goal_time_s   int check (goal_time_s is null or goal_time_s between 60 and 172800),
  result_time_s int check (result_time_s is null or result_time_s between 60 and 172800),
  notes         text check (notes is null or char_length(notes) <= 1000),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index client_races_client_idx on public.client_races (client_id, race_on);
create trigger client_races_updated_at before update on public.client_races
  for each row execute function public.set_updated_at();

create table public.client_trips (
  id          uuid primary key default gen_random_uuid(),
  client_id   uuid not null references public.clients(id) on delete cascade,
  starts_on   date not null,
  ends_on     date not null,
  place       text check (place is null or char_length(place) <= 120),
  has_gym     boolean not null default false,
  notes       text check (notes is null or char_length(notes) <= 1000),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint client_trips_dates check (ends_on >= starts_on and ends_on - starts_on <= 90)
);
create index client_trips_client_idx on public.client_trips (client_id, starts_on);
create trigger client_trips_updated_at before update on public.client_trips
  for each row execute function public.set_updated_at();

create table public.quarter_reviews (
  client_id     uuid not null references public.clients(id) on delete cascade,
  quarter_start date not null,
  coach_note    text check (coach_note is null or char_length(coach_note) <= 3000),
  goals         text check (goals is null or char_length(goals) <= 3000),
  updated_by    uuid references public.profiles(id) on delete set null,
  updated_at    timestamptz not null default now(),
  primary key (client_id, quarter_start)
);
create trigger quarter_reviews_updated_at before update on public.quarter_reviews
  for each row execute function public.set_updated_at();

alter table public.client_races enable row level security;
alter table public.client_trips enable row level security;
alter table public.quarter_reviews enable row level security;

revoke all on public.client_races, public.client_trips, public.quarter_reviews from anon;
grant select, insert, update, delete on public.client_races, public.client_trips to authenticated;
grant select, insert, update on public.quarter_reviews to authenticated;
grant all on public.client_races, public.client_trips, public.quarter_reviews to service_role;

create policy coach_all on public.client_races for all to authenticated
  using (public.is_coach()) with check (public.is_coach());
create policy coach_all on public.client_trips for all to authenticated
  using (public.is_coach()) with check (public.is_coach());
create policy coach_all on public.quarter_reviews for all to authenticated
  using (public.is_coach()) with check (public.is_coach());

create policy client_own_all on public.client_races for all to authenticated
  using (client_id = public.current_client_id())
  with check (client_id = public.current_client_id());
create policy client_own_all on public.client_trips for all to authenticated
  using (client_id = public.current_client_id())
  with check (client_id = public.current_client_id());
create policy client_own_select on public.quarter_reviews for select to authenticated
  using (client_id = public.current_client_id());

commit;
