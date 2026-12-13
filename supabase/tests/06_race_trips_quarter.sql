begin;

set local role authenticated;

-- Client A manages her own race and trip.
select set_config('request.jwt.claims', '{"sub":"a1a1a1a1-0000-0000-0000-0000000000a1","role":"authenticated"}', true);
insert into public.client_races (client_id, name, race_on, kind, distance_m, goal_time_s)
values (public.current_client_id(), 'Bečki polumaraton', '2027-04-18', 'run', 21097, 7200);
insert into public.client_trips (client_id, starts_on, ends_on, place, has_gym)
values (public.current_client_id(), '2026-12-15', '2026-12-18', 'Milano', true);

do $$ begin
  assert (select count(*) from public.client_races) = 1, 'client sees own race';
  assert (select count(*) from public.client_trips) = 1, 'client sees own trip';
  begin
    insert into public.quarter_reviews (client_id, quarter_start, coach_note) values (public.current_client_id(), '2026-10-01', 'Sama sebi');
    raise exception 'client must not write a quarter review';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.client_trips (client_id, starts_on, ends_on) values (public.current_client_id(), '2026-12-20', '2026-12-19');
    raise exception 'trip cannot end before it starts';
  exception when check_violation then null;
  end;
end $$;

-- Client B sees none of it and cannot write for A.
select set_config('request.jwt.claims', '{"sub":"b1b1b1b1-0000-0000-0000-0000000000b1","role":"authenticated"}', true);
do $$ begin
  assert not exists (select 1 from public.client_races), 'cannot read another race';
  assert not exists (select 1 from public.client_trips), 'cannot read another trip';
  begin
    insert into public.client_races (client_id, name, race_on) values ('aaaaaaaa-0000-0000-0000-00000000000a', 'Tuđa trka', '2027-01-01');
    raise exception 'cannot add a race for another client';
  exception when insufficient_privilege then null;
  end;
end $$;

-- Coach sees both and writes the quarter review; the client reads it.
select set_config('request.jwt.claims', '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated","aal":"aal2"}', true);
insert into public.quarter_reviews (client_id, quarter_start, coach_note, goals)
values ('aaaaaaaa-0000-0000-0000-00000000000a', '2026-10-01', 'Odličan kvartal.', 'Polumaraton ispod 2h');
do $$ begin
  assert (select count(*) from public.client_races) = 1, 'coach sees races';
  assert (select count(*) from public.client_trips) = 1, 'coach sees trips';
end $$;

select set_config('request.jwt.claims', '{"sub":"a1a1a1a1-0000-0000-0000-0000000000a1","role":"authenticated"}', true);
do $$ begin
  assert (select goals from public.quarter_reviews) = 'Polumaraton ispod 2h', 'client reads her quarter review';
end $$;
update public.quarter_reviews set goals = 'Promenjeno';
do $$ begin
  assert (select goals from public.quarter_reviews) = 'Polumaraton ispod 2h', 'client cannot change the review';
end $$;

rollback;
