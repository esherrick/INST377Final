-- stores the asteroids people track
-- asteroid_id is unique so nothing is saved twice
create table watchlist (
  id bigint generated always as identity primary key,
  asteroid_id text not null unique,
  name text not null,
  created_at timestamptz default now()
);
-- rls is on with no policies so only the server secret key can read or write this table
alter table watchlist enable row level security;
