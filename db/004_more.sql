alter table users add column lang text check (lang in ('en', 'es'));
alter table users add column photo uuid;

-- A gathering that repeats. The app keeps about two months of dates made ahead of time, each one a
-- normal gathering with its own answers, comments and photos.
create table series (
  id           uuid primary key default gen_random_uuid(),
  circle_id    uuid not null references circles on delete cascade,
  host_id      uuid not null references users on delete cascade,
  every        text not null check (every in ('week', 'two', 'month')),
  local_start  timestamp not null,   -- on the group's own clock, so 6 PM stays 6 PM when the clocks change
  local_end    timestamp not null,
  next_n       int not null default 0,
  title        text not null,
  place        text not null,
  note         text not null,
  art          text not null,
  everyone     boolean not null,
  invited      uuid[] not null default '{}',
  stopped_at   timestamptz,
  created_at   timestamptz not null default now()
);
alter table gatherings add column series_id uuid references series on delete set null;
alter table gatherings add column series_n int;
create index on gatherings (series_id, series_n);

alter table photos add column kind text not null default 'photo' check (kind in ('photo', 'video'));
alter table photos add column status text not null default 'ready' check (status in ('ready', 'processing', 'failed'));
create index on photos (created_at) where status = 'processing';

-- Videos arrive in pieces, so a dropped connection doesn't mean starting over.
create table uploads (
  id            uuid primary key default gen_random_uuid(),
  gathering_id  uuid not null references gatherings on delete cascade,
  user_id       uuid references users on delete cascade,
  rsvp_id       uuid references rsvps on delete cascade,
  size          bigint not null,
  received      bigint not null default 0,
  created_at    timestamptz not null default now()
);
