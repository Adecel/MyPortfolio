-- Live chat ⇄ WhatsApp. Run once in the Supabase SQL editor, after schema.sql.
-- Visitors never touch these tables directly: the "chat" and "whatsapp-webhook" Edge Functions
-- read and write them with the service key. You (the admin) can read them.

create table if not exists public.chat_conversations (
  id              uuid primary key default gen_random_uuid(),
  secret          uuid not null unique default gen_random_uuid(),  -- the visitor's key to this conversation
  visitor_name    text not null default 'Anonymous',
  short_code      text not null unique,                            -- "#K7Q2" shown on WhatsApp
  ip_hash         text,
  created_at      timestamptz not null default now(),
  last_message_at timestamptz not null default now()
);

create table if not exists public.chat_messages (
  id              bigint generated always as identity primary key,
  conversation_id uuid not null references public.chat_conversations (id) on delete cascade,
  sender          text not null check (sender in ('visitor', 'owner')),
  body            text not null check (char_length(body) between 1 and 2000),
  created_at      timestamptz not null default now()
);
create index if not exists chat_messages_conversation_idx on public.chat_messages (conversation_id, id);

-- every WhatsApp message sent to you about a conversation, so a swipe-reply finds its way back
create table if not exists public.chat_wa_links (
  wa_message_id   text primary key,
  conversation_id uuid not null references public.chat_conversations (id) on delete cascade,
  message_id      bigint references public.chat_messages (id) on delete cascade,
  kind            text not null default 'text',      -- 'text' or 'template'
  created_at      timestamptz not null default now()
);

alter table public.chat_conversations enable row level security;
alter table public.chat_messages      enable row level security;
alter table public.chat_wa_links      enable row level security;

grant select, delete on public.chat_conversations, public.chat_messages to authenticated;

drop policy if exists "admin read" on public.chat_conversations;
create policy "admin read" on public.chat_conversations for select to authenticated using (public.is_admin());
drop policy if exists "admin delete" on public.chat_conversations;
create policy "admin delete" on public.chat_conversations for delete to authenticated using (public.is_admin());
drop policy if exists "admin read" on public.chat_messages;
create policy "admin read" on public.chat_messages for select to authenticated using (public.is_admin());
