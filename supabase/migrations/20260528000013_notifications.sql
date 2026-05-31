-- 0013 — Notifications inbox. Sourced from §10 (Notifications).

create table notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references profiles(id) on delete cascade,
  actor_id uuid references profiles(id) on delete set null,
  type text not null,
  target_type text,
  target_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index notifications_recipient_created_idx on notifications(recipient_id, created_at desc);
create index notifications_unread_idx on notifications(recipient_id, read_at) where read_at is null;
