create table users (
  id           uuid primary key default gen_random_uuid(),
  phone        text not null unique,
  name         text,
  birth_month  int check (birth_month between 1 and 12),
  birth_day    int check (birth_day between 1 and 31),
  sms_alerts   boolean not null default false,
  feed_token   text not null unique,
  created_at   timestamptz not null default now()
);

create table login_codes (
  id          uuid primary key default gen_random_uuid(),
  phone       text not null,
  ip          text not null,
  code_hash   text,             -- null when Twilio Verify holds the code
  attempts    int not null default 0,
  sent        boolean not null default true,
  expires_at  timestamptz not null,
  created_at  timestamptz not null default now()
);
create index on login_codes (phone, created_at desc);
create index on login_codes (created_at);

create table sessions (
  token_hash  text primary key,
  user_id     uuid not null references users on delete cascade,
  expires_at  timestamptz not null
);

create table circles (
  id            uuid primary key default gen_random_uuid(),
  name          text not null,
  timezone      text not null,
  invite_token  text not null unique,
  created_at    timestamptz not null default now()
);

create table members (
  circle_id  uuid not null references circles on delete cascade,
  user_id    uuid not null references users on delete cascade,
  is_owner   boolean not null default false,
  joined_at  timestamptz not null default now(),
  primary key (circle_id, user_id)
);
create index on members (user_id);

-- "I'm around". Expiry is a timestamp checked on every read, so a stale one can never show.
create table signals (
  circle_id   uuid not null,
  user_id     uuid not null,
  day         date not null,
  kind        text not null check (kind in ('invite', 'host')),
  from_time   time,
  until_time  time,
  expires_at  timestamptz not null,
  primary key (circle_id, user_id, day),
  foreign key (circle_id, user_id) references members (circle_id, user_id) on delete cascade
);

create table gatherings (
  id            uuid primary key default gen_random_uuid(),
  circle_id     uuid not null references circles on delete cascade,
  host_id       uuid not null references users on delete cascade,
  title         text not null,
  place         text not null default '',
  note          text not null default '',
  art           text not null default 'bonfire',
  starts_at     timestamptz not null,
  ends_at       timestamptz not null,
  guest_token   text not null unique,
  revision      int not null default 0,
  cancelled_at  timestamptz,
  reminded_at   timestamptz,
  created_at    timestamptz not null default now(),
  check (ends_at > starts_at)
);
create index on gatherings (circle_id, starts_at);

-- One row per answer, from a member (user_id) or from a guest with the link (guest_name + key).
create table rsvps (
  id              uuid primary key default gen_random_uuid(),
  gathering_id    uuid not null references gatherings on delete cascade,
  user_id         uuid references users on delete cascade,
  guest_name      text,
  guest_key_hash  text,
  answer          text not null check (answer in ('in', 'maybe', 'no')),
  party_size      int not null default 1 check (party_size between 1 and 20),
  created_at      timestamptz not null default now(),
  unique (gathering_id, user_id),
  unique (gathering_id, guest_key_hash),
  check ((user_id is null) <> (guest_name is null))
);

create table items (
  id            uuid primary key default gen_random_uuid(),
  gathering_id  uuid not null references gatherings on delete cascade,
  label         text not null,
  rsvp_id       uuid references rsvps on delete set null,
  created_at    timestamptz not null default now()
);
create index on items (gathering_id);

create table comments (
  id            uuid primary key default gen_random_uuid(),
  gathering_id  uuid not null references gatherings on delete cascade,
  user_id       uuid not null references users on delete cascade,
  body          text not null,
  created_at    timestamptz not null default now()
);
create index on comments (gathering_id, created_at);

create table photos (
  id            uuid primary key default gen_random_uuid(),
  gathering_id  uuid not null references gatherings on delete cascade,
  user_id       uuid references users on delete set null,
  rsvp_id       uuid references rsvps on delete set null,
  width         int not null,
  height        int not null,
  created_at    timestamptz not null default now()
);
create index on photos (gathering_id, created_at);

create table push_subscriptions (
  endpoint    text primary key,
  user_id     uuid not null references users on delete cascade,
  p256dh      text not null,
  auth        text not null,
  created_at  timestamptz not null default now()
);
create index on push_subscriptions (user_id);

create table settings (
  key    text primary key,
  value  jsonb not null
);
