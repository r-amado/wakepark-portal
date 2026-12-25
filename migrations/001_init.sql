create table if not exists allowlist (
  email text primary key,
  name text,
  organization text,
  role text not null check (role in ('viewer', 'admin')),
  created_at timestamptz not null default now()
);

create table if not exists otp_codes (
  id text primary key,
  email text not null,
  code_hash text not null,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists otp_codes_email_idx on otp_codes (email, created_at desc);

create table if not exists sessions (
  id text primary key,
  token_hash text not null unique,
  email text not null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create index if not exists sessions_email_idx on sessions (email);

create table if not exists audit_log (
  id text primary key,
  email text,
  action text not null,
  document_id text,
  detail text,
  ip text,
  created_at timestamptz not null default now()
);

create index if not exists audit_log_created_idx on audit_log (created_at desc);

create table if not exists rate_limits (
  key text primary key,
  window_start timestamptz not null,
  count integer not null
);

create table if not exists app_secrets (
  name text primary key,
  value text not null,
  created_at timestamptz not null default now()
);

create table if not exists documents (
  id text primary key,
  date text not null,
  date_display text not null,
  entity text not null,
  entities jsonb not null,
  direction text not null,
  title text not null,
  scope text not null,
  pages integer not null,
  filename text not null,
  size_bytes bigint not null,
  source text not null,
  storage text not null default 'file',
  created_at timestamptz not null default now()
);

create table if not exists document_blobs (
  document_id text primary key references documents(id),
  bytes bytea not null
);

insert into allowlist (email, name, organization, role)
values
  ('ricardo.amado@tyurama.com', 'Ricardo Amado', 'Tyurama', 'admin'),
  ('ricardo@amado.com.pt', 'Ricardo Amado', 'Tyurama', 'admin')
on conflict (email) do nothing;
