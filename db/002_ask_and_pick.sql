-- "Who's around today?" One per circle per day, so nobody gets buzzed over and over.
create table asks (
  circle_id   uuid not null,
  user_id     uuid not null,
  day         date not null,
  created_at  timestamptz not null default now(),
  primary key (circle_id, day),
  foreign key (circle_id, user_id) references members (circle_id, user_id) on delete cascade
);

-- 'busy' is only used to answer an ask with "not today".
alter table signals drop constraint signals_kind_check;
alter table signals add constraint signals_kind_check check (kind in ('invite', 'host', 'busy'));

-- People who said "I'd come" to someone who can host.
create table takers (
  circle_id  uuid not null,
  host_id    uuid not null,
  day        date not null,
  user_id    uuid not null references users on delete cascade,
  primary key (circle_id, host_id, day, user_id),
  foreign key (circle_id, host_id, day) references signals (circle_id, user_id, day) on delete cascade,
  foreign key (circle_id, user_id) references members (circle_id, user_id) on delete cascade
);

-- A gathering is for the whole circle, or only for the people listed in invited.
alter table gatherings add column everyone boolean not null default true;
create table invited (
  gathering_id  uuid not null references gatherings on delete cascade,
  user_id       uuid not null references users on delete cascade,
  primary key (gathering_id, user_id)
);

-- The one rule for who may see a gathering. Every member-facing query goes through it.
create function can_see(g gatherings, viewer uuid) returns boolean language sql stable as $$
  select exists (select 1 from members m where m.circle_id = g.circle_id and m.user_id = viewer)
    and (g.everyone or g.host_id = viewer
      or exists (select 1 from invited i where i.gathering_id = g.id and i.user_id = viewer))
$$;
