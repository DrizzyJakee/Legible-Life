-- 0024 — Phase 5: comment threading + engagement notifications.
--
-- (1) Comment idempotency (project G2): an optional client_token + a partial
--     unique index so a double-submitted POST /comments collapses to one row.
-- (2) One-level-deep replies (project G3): a BEFORE INSERT guard rejects a reply
--     whose parent is itself a reply, and makes every reply inherit its parent's
--     root target (so all comments on a post carry target_type='activity_event',
--     target_id=<event> and the feed/post reads stay post-centric).
-- (3) Exactly-one notification per like/comment on someone else's post
--     (project G4): AFTER INSERT triggers — mirroring the Phase-3
--     sync_rating_activity trigger pattern — write a single notifications row to
--     the post owner. No push is sent (Phase 10 owns delivery). Likes are
--     post-likes only (target_type='activity_event'); a like uses the reactions
--     unique constraint for idempotency, so a duplicate insert never fires the
--     trigger twice. Self-actions write no notification.

-- (1) idempotency key ---------------------------------------------------------
alter table comments add column if not exists client_token uuid;

create unique index if not exists comments_user_client_token_uidx
  on comments (user_id, client_token)
  where client_token is not null;

-- (2) one-level depth guard ---------------------------------------------------
create or replace function enforce_comment_depth()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  parent_parent uuid;
  parent_target_type text;
  parent_target_id uuid;
begin
  if new.parent_comment_id is not null then
    select parent_comment_id, target_type, target_id
      into parent_parent, parent_target_type, parent_target_id
      from comments
      where id = new.parent_comment_id;
    if not found then
      raise exception 'parent comment % not found', new.parent_comment_id;
    end if;
    if parent_parent is not null then
      raise exception 'replies are at most one level deep (parent % is itself a reply)',
        new.parent_comment_id;
    end if;
    -- inherit the parent's root target so the whole thread shares the post target
    new.target_type := parent_target_type;
    new.target_id := parent_target_id;
  end if;
  return new;
end;
$$;

drop trigger if exists comments_enforce_depth on comments;
create trigger comments_enforce_depth
  before insert on comments
  for each row
  execute function enforce_comment_depth();

-- (3a) one notification per comment on someone else's content -----------------
create or replace function notify_on_comment()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_owner uuid;
begin
  v_owner := target_owner(new.target_type, new.target_id);
  if v_owner is not null and v_owner <> new.user_id then
    insert into notifications (recipient_id, actor_id, type, target_type, target_id)
    values (v_owner, new.user_id, 'comment', new.target_type, new.target_id);
  end if;
  return new;
end;
$$;

drop trigger if exists comments_notify on comments;
create trigger comments_notify
  after insert on comments
  for each row
  execute function notify_on_comment();

-- (3b) one notification per post-like on someone else's content ---------------
create or replace function notify_on_reaction()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_owner uuid;
begin
  if new.reaction_type = 'like' and new.target_type = 'activity_event' then
    v_owner := target_owner(new.target_type, new.target_id);
    if v_owner is not null and v_owner <> new.user_id then
      insert into notifications (recipient_id, actor_id, type, target_type, target_id)
      values (v_owner, new.user_id, 'like', new.target_type, new.target_id);
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists reactions_notify on reactions;
create trigger reactions_notify
  after insert on reactions
  for each row
  execute function notify_on_reaction();
