-- =============================================================================
-- ROZZOR — Migration 0003: Unified Gemini AI Assistant Metadata (Additive Only)
-- =============================================================================
-- Stores conversation metadata, text messages, attachment metadata, and usage
-- logs ONLY. Never store API keys or raw uploaded file binaries in these tables.
-- =============================================================================

create table if not exists public.ai_conversations (
  id uuid primary key default gen_random_uuid(),
  owner_profile_id uuid references public.profiles (id) on delete cascade,
  guest_session_hash text,
  portal_scope text not null default 'storefront' check (
    portal_scope in ('storefront', 'ceo', 'manager', 'staff', 'rozzorwise')
  ),
  title text not null default 'New conversation',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_ai_conversations_owner on public.ai_conversations (owner_profile_id, updated_at desc);

create table if not exists public.ai_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.ai_conversations (id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content_text text not null default '',
  extracted_json jsonb,
  model_name text,
  is_error boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists idx_ai_messages_convo on public.ai_messages (conversation_id, created_at asc);

create table if not exists public.ai_attachment_meta (
  id uuid primary key default gen_random_uuid(),
  owner_profile_id uuid references public.profiles (id) on delete cascade,
  conversation_id uuid references public.ai_conversations (id) on delete set null,
  file_name text not null,
  mime_type text not null,
  file_kind text not null check (file_kind in ('image', 'pdf', 'docx', 'spreadsheet', 'text')),
  size_bytes integer not null check (size_bytes >= 0),
  sha256_hash text not null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index if not exists idx_ai_attachment_owner on public.ai_attachment_meta (owner_profile_id, created_at desc);
create index if not exists idx_ai_attachment_sha on public.ai_attachment_meta (sha256_hash);

create table if not exists public.ai_usage_logs (
  id uuid primary key default gen_random_uuid(),
  actor_profile_id uuid references public.profiles (id) on delete set null,
  actor_role text not null,
  portal_scope text not null,
  model_name text not null,
  attachment_count integer not null default 0,
  structured_mode boolean not null default false,
  status text not null check (status in ('ok', 'error')),
  error_summary text,
  created_at timestamptz not null default now()
);
create index if not exists idx_ai_usage_created on public.ai_usage_logs (created_at desc);

drop trigger if exists trg_ai_conversations_updated_at on public.ai_conversations;
create trigger trg_ai_conversations_updated_at
  before update on public.ai_conversations
  for each row execute function public.set_updated_at();

alter table public.ai_conversations enable row level security;
alter table public.ai_messages enable row level security;
alter table public.ai_attachment_meta enable row level security;
alter table public.ai_usage_logs enable row level security;

drop policy if exists "Users read own ai conversations" on public.ai_conversations;
create policy "Users read own ai conversations" on public.ai_conversations for select using (
  owner_profile_id in (select id from public.profiles where auth_user_id = auth.uid())
  or public.current_rozzor_role() = 'ceo'
);

drop policy if exists "Users manage own ai conversations" on public.ai_conversations;
create policy "Users manage own ai conversations" on public.ai_conversations for all using (
  owner_profile_id in (select id from public.profiles where auth_user_id = auth.uid())
);

drop policy if exists "Users read own ai messages" on public.ai_messages;
create policy "Users read own ai messages" on public.ai_messages for select using (
  conversation_id in (
    select id from public.ai_conversations
    where owner_profile_id in (select id from public.profiles where auth_user_id = auth.uid())
  )
  or public.current_rozzor_role() = 'ceo'
);

drop policy if exists "Users read own ai attachment meta" on public.ai_attachment_meta;
create policy "Users read own ai attachment meta" on public.ai_attachment_meta for select using (
  owner_profile_id in (select id from public.profiles where auth_user_id = auth.uid())
  or public.current_rozzor_role() = 'ceo'
);

drop policy if exists "CEO reads ai usage logs" on public.ai_usage_logs;
create policy "CEO reads ai usage logs" on public.ai_usage_logs for select using (
  public.current_rozzor_role() = 'ceo'
);
