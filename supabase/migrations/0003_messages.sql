-- WhatsApp Cloud API credentials. RLS on with NO policies: only the server (service role) can read or write.
create table public.school_secrets (
  school_id uuid primary key references public.schools(id) on delete cascade,
  whatsapp_token text,
  whatsapp_app_secret text,
  whatsapp_verify_token text,
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);
alter table public.school_secrets enable row level security;

alter table public.messages add column if not exists title text;
create index if not exists messages_class_created_idx on public.messages (class_id, created_at desc);
create index if not exists messages_scheduled_idx on public.messages (scheduled_at) where status = 'scheduled';
