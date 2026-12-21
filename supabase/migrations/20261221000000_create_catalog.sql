-- Catalog tables: sports, teams, events and markets.
-- Money (stakes, pools, payouts) is not stored here: the Soroban contract owns it.

create table public.sports (
  code text primary key check (code = upper(code)),
  name text not null
);

create table public.teams (
  id uuid primary key default gen_random_uuid(),
  sport_code text not null references public.sports (code),
  name text not null,
  created_at timestamptz not null default now(),
  unique (sport_code, name)
);

create table public.events (
  id uuid primary key default gen_random_uuid(),
  provider text not null,
  external_event_id text not null,
  sport_code text not null references public.sports (code),
  league text not null,
  home_team_id uuid not null references public.teams (id),
  away_team_id uuid not null references public.teams (id),
  starts_at timestamptz not null,
  status text not null default 'SCHEDULED'
    check (status in ('SCHEDULED', 'LIVE', 'FINISHED', 'POSTPONED', 'CANCELLED', 'ABANDONED')),
  home_score integer check (home_score >= 0),
  away_score integer check (away_score >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (provider, external_event_id),
  check (home_team_id <> away_team_id)
);

create index events_starts_at_idx on public.events (starts_at);

create table public.markets (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id),
  question text not null check (length(question) between 1 and 200),
  mechanism text not null default 'PARI_MUTUEL'
    check (mechanism in ('PARI_MUTUEL', 'BINARY_AMM')),
  status text not null default 'CREATED'
    check (status in ('CREATED', 'OPEN', 'CLOSED', 'RESOLUTION_PROPOSED',
                      'RESOLVED', 'CLAIMABLE', 'FINALIZED', 'CANCELLED')),
  outcome text check (outcome in ('YES', 'NO', 'CANCELLED')),
  opens_at timestamptz not null,
  closes_at timestamptz not null,
  -- Both are null until the market exists on-chain. The contract address is
  -- stored too because market ids start again whenever the contract is redeployed.
  contract_id text,
  contract_market_id bigint check (contract_market_id >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (event_id, question),
  unique (contract_id, contract_market_id),
  check (closes_at > opens_at),
  check ((contract_id is null) = (contract_market_id is null)),
  -- A market that is not on-chain can only be a draft.
  check (status = 'CREATED' or contract_id is not null)
);

create index markets_status_closes_at_idx on public.markets (status, closes_at);

create function public.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger events_set_updated_at before update on public.events
  for each row execute function public.set_updated_at();
create trigger markets_set_updated_at before update on public.markets
  for each row execute function public.set_updated_at();

-- Only the backend (service_role) may use these tables. The frontend goes
-- through the API, so the public anon key gets no access at all.
alter table public.sports enable row level security;
alter table public.teams enable row level security;
alter table public.events enable row level security;
alter table public.markets enable row level security;

revoke all on public.sports, public.teams, public.events, public.markets
  from anon, authenticated;
grant select, insert, update, delete
  on public.sports, public.teams, public.events, public.markets
  to service_role;

insert into public.sports (code, name) values ('FOOTBALL', 'Football');
