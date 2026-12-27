-- Run once in Supabase > SQL Editor
create table if not exists events(id bigint generated always as identity primary key, name text not null unique, created_at timestamptz default now());
create table if not exists team_leaders(username text primary key, full_name text not null, password_hash text not null);
alter table invitations add column if not exists leader text references team_leaders(username);
create table if not exists attendance(
  event_id bigint not null references events(id), code text not null,
  leader_name text, check_in timestamptz not null default now(), in_by text not null,
  check_out timestamptz, out_by text,
  primary key(event_id, code));
alter table events disable row level security;
alter table team_leaders disable row level security;
alter table attendance disable row level security;
grant select, insert, update on events, team_leaders, attendance to anon;

-- Event details
alter table events add column if not exists event_date date;
alter table events add column if not exists location text;
alter table events add column if not exists notes text;
