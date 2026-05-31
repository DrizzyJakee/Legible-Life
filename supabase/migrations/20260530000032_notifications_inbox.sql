-- 0032 — Notifications inbox + push (Phase 10, project L1–L4).
--
-- Adds recipient-only RLS on `notifications` (closing the 0013 gap), the inbox
-- read model (category mapper + list/unread/mark fns), the four missing
-- producers (friend_request / friend_accept / follow / list_remix), and the push
-- machinery (per-category preferences + device tokens + the at-most-once,
-- pref-gated claim). All additive; existing producers (notify_on_comment /
-- notify_on_reaction / recalculate_accolades) are untouched. SECURITY DEFINER /
-- service-role writes bypass the new RLS, so the existing inserts keep working.

-- 1. RLS on notifications (project L1; defense-in-depth for Phase 11 audit) -----
alter table notifications enable row level security;

drop policy if exists notifications_select_own on notifications;
create policy notifications_select_own on notifications
  for select using (recipient_id = auth.uid());

drop policy if exists notifications_update_own on notifications;
create policy notifications_update_own on notifications
  for update using (recipient_id = auth.uid())
  with check (recipient_id = auth.uid());

-- At-most-once push marker.
alter table notifications add column if not exists pushed_at timestamptz;

create index if not exists notifications_push_pending_idx
  on notifications (recipient_id)
  where pushed_at is null;

-- 2. Tab category mapper (project L2) -----------------------------------------
-- Routes by (type, target_type): a comment/like on a ranking is a Lists event;
-- on an activity_event it is a Comments/Likes event. Immutable so it can drive a
-- WHERE filter without per-row surprise.
create or replace function notification_category(p_type text, p_target_type text)
returns text
language sql
immutable
set search_path = public
as $$
  select case
    when p_type = 'accolade_earned' then 'accolades'
    when p_type in ('follow', 'friend_request', 'friend_accept') then 'follows'
    when p_type = 'list_remix' then 'lists'
    when p_type in ('comment', 'like') and p_target_type = 'ranking' then 'lists'
    when p_type = 'comment' then 'comments'
    when p_type = 'like' then 'likes'
    else 'comments'  -- unreachable for seeded/produced types; keeps the column valid
  end;
$$;

-- 3. Inbox reads (all SECURITY DEFINER) ---------------------------------------
-- Keyset page over (created_at desc, id desc). actor_id is hydrated to a profile
-- by the edge runtime. p_tab='all' returns every category.
create or replace function notifications_list(
  p_recipient uuid,
  p_tab text,
  p_cursor_created timestamptz,
  p_cursor_id uuid,
  p_limit int
)
returns table (
  id uuid,
  type text,
  category text,
  actor_id uuid,
  target_type text,
  target_id uuid,
  metadata jsonb,
  read_at timestamptz,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  select
    n.id,
    n.type,
    notification_category(n.type, n.target_type) as category,
    n.actor_id,
    n.target_type,
    n.target_id,
    n.metadata,
    n.read_at,
    n.created_at
  from notifications n
  where n.recipient_id = p_recipient
    and (p_tab = 'all' or notification_category(n.type, n.target_type) = p_tab)
    and (
      p_cursor_created is null
      or (n.created_at, n.id) < (p_cursor_created, p_cursor_id)
    )
  order by n.created_at desc, n.id desc
  limit greatest(1, least(coalesce(p_limit, 30), 50));
$$;

create or replace function notifications_unread_count(p_recipient uuid)
returns int
language sql
stable
security definer
set search_path = public
as $$
  select count(*)::int
  from notifications
  where recipient_id = p_recipient and read_at is null;
$$;

create or replace function mark_notifications_read(p_recipient uuid, p_ids uuid[])
returns int
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  v_count int;
begin
  update notifications
     set read_at = now()
   where recipient_id = p_recipient
     and id = any(p_ids)
     and read_at is null;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

create or replace function mark_all_notifications_read(p_recipient uuid)
returns int
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  v_count int;
begin
  update notifications
     set read_at = now()
   where recipient_id = p_recipient
     and read_at is null;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- 4. Missing producers (single insert per recipient, self-guarded) ------------
-- Follows tab: friend_request (on a pending request → addressee), friend_accept
-- (on accept → original requester), follow (on a follow → followed).
create or replace function notify_on_friendship()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    if new.status = 'pending' and new.requester_id <> new.addressee_id then
      insert into notifications (recipient_id, actor_id, type, target_type, target_id)
      values (new.addressee_id, new.requester_id, 'friend_request', 'profile', new.requester_id);
    end if;
  elsif tg_op = 'UPDATE' then
    if new.status = 'accepted'
       and coalesce(old.status, '') <> 'accepted'
       and new.requester_id <> new.addressee_id then
      insert into notifications (recipient_id, actor_id, type, target_type, target_id)
      values (new.requester_id, new.addressee_id, 'friend_accept', 'profile', new.addressee_id);
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists friendships_notify on friendships;
create trigger friendships_notify
  after insert or update on friendships
  for each row
  execute function notify_on_friendship();

create or replace function notify_on_follow()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.follower_id <> new.following_id then
    insert into notifications (recipient_id, actor_id, type, target_type, target_id)
    values (new.following_id, new.follower_id, 'follow', 'profile', new.follower_id);
  end if;
  return new;
end;
$$;

drop trigger if exists follows_notify on follows;
create trigger follows_notify
  after insert on follows
  for each row
  execute function notify_on_follow();

-- Lists tab: list_remix (on make_my_version → source owner). make_my_version v2
-- = the 0029 body + one notification to the source owner (skipped on self-remix).
create or replace function make_my_version(p_viewer uuid, p_source_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_owner uuid;
  v_title text;
  v_description text;
  v_category text;
  v_visibility text;
  v_new_id uuid;
begin
  select user_id, title, description, category, visibility
    into v_owner, v_title, v_description, v_category, v_visibility
    from rankings where id = p_source_id;
  if v_owner is null then
    raise exception 'source ranking % not found', p_source_id using errcode = 'P0002';
  end if;
  if not can_view(p_viewer, v_owner, v_visibility) then
    raise exception 'source ranking % is not viewable by %', p_source_id, p_viewer
      using errcode = '42501';
  end if;

  insert into rankings
    (user_id, title, description, category, visibility, source_ranking_id, source_ranking_title)
  values
    (p_viewer, v_title, v_description, v_category, 'public', p_source_id, v_title)
  returning id into v_new_id;

  insert into ranking_items (ranking_id, item_id, position, note)
  select v_new_id, item_id, position, note
    from ranking_items where ranking_id = p_source_id;

  -- Phase 10: notify the source owner of the remix (Lists tab; single insert).
  if v_owner <> p_viewer then
    insert into notifications (recipient_id, actor_id, type, target_type, target_id, metadata)
    values (
      v_owner, p_viewer, 'list_remix', 'ranking', v_new_id,
      jsonb_build_object('source_ranking_id', p_source_id, 'title', v_title)
    );
  end if;

  return v_new_id;
end;
$$;

-- 5. Push preferences + device tokens (project L4) ----------------------------
create table if not exists notification_preferences (
  user_id uuid primary key references profiles(id) on delete cascade,
  push_comments boolean not null default true,
  push_friend_requests boolean not null default true,
  push_accolades boolean not null default true,
  updated_at timestamptz not null default now()
);

alter table notification_preferences enable row level security;
drop policy if exists notification_preferences_own on notification_preferences;
create policy notification_preferences_own on notification_preferences
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

create table if not exists device_push_tokens (
  user_id uuid not null references profiles(id) on delete cascade,
  token text not null,
  platform text not null check (platform in ('ios', 'android')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, token)
);

alter table device_push_tokens enable row level security;
drop policy if exists device_push_tokens_own on device_push_tokens;
create policy device_push_tokens_own on device_push_tokens
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- 6. At-most-once, pref-gated push claim (project L3) -------------------------
-- Stamps pushed_at and returns the push-eligible rows × the recipient's tokens.
-- Eligible types = comment / friend_request / accolade_earned ONLY (never likes
-- or saves). A missing preferences row defaults every category on. Nothing is
-- stamped when the user has no device token, so a later registration can still
-- deliver. Idempotent: a second call returns nothing.
create or replace function claim_notification_pushes(p_recipient uuid)
returns table (
  notification_id uuid,
  type text,
  actor_name text,
  target_type text,
  target_id uuid,
  metadata jsonb,
  token text,
  platform text
)
language plpgsql
volatile
security definer
set search_path = public
as $$
begin
  return query
  with eligible as (
    update notifications n
       set pushed_at = now()
     where n.recipient_id = p_recipient
       and n.pushed_at is null
       and n.type in ('comment', 'friend_request', 'accolade_earned')
       and exists (select 1 from device_push_tokens dt where dt.user_id = p_recipient)
       and coalesce(
             (select case n.type
                       when 'comment' then p.push_comments
                       when 'friend_request' then p.push_friend_requests
                       when 'accolade_earned' then p.push_accolades
                     end
                from notification_preferences p
               where p.user_id = p_recipient),
             true
           )
    returning n.id, n.type, n.actor_id, n.target_type, n.target_id, n.metadata
  )
  select
    e.id,
    e.type,
    (select pr.display_name from profiles pr where pr.id = e.actor_id) as actor_name,
    e.target_type,
    e.target_id,
    e.metadata,
    t.token,
    t.platform
  from eligible e
  join device_push_tokens t on t.user_id = p_recipient;
end;
$$;
