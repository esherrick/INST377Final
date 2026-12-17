create table watchlist (
  id bigint generated always as identity primary key,
  asteroid_id text not null unique,
  name text not null,
  created_at timestamptz default now()
);
alter table watchlist enable row level security;
