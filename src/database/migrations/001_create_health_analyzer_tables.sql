create extension if not exists "pgcrypto";

create table if not exists api_endpoints (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  name varchar(120),
  url text not null,
  method varchar(12) not null default 'GET',
  headers jsonb,
  timeout_ms integer not null default 15000,
  follow_redirects boolean not null default true,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists health_checks (
  id uuid primary key default gen_random_uuid(),
  endpoint_id uuid not null references api_endpoints(id) on delete cascade,
  status varchar(24) not null,
  status_code integer,
  response_time_ms integer,
  dns_result jsonb,
  ssl_result jsonb,
  security_headers jsonb not null default '[]'::jsonb,
  cache_headers jsonb not null default '[]'::jsonb,
  compression_result jsonb,
  rate_limit_result jsonb,
  error_message text,
  checked_at timestamptz not null default now()
);

create index if not exists idx_api_endpoints_user_id on api_endpoints(user_id);
create index if not exists idx_api_endpoints_url on api_endpoints(url);
create index if not exists idx_health_checks_endpoint_checked_at on health_checks(endpoint_id, checked_at desc);
create index if not exists idx_health_checks_status on health_checks(status);
