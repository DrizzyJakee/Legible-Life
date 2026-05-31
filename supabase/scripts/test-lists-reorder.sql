-- Phase 7 transactional-reorder proofs (ACCEPTANCE P7d / project H2).
-- Self-contained BEGIN…ROLLBACK fixtures. reorder_ranking is SECURITY DEFINER and
-- takes the viewer as a parameter (ownership checked inside), so it is called
-- directly. Proves: a valid permutation renumbers to unique+contiguous 1..n; a
-- non-owner is rejected; a non-permutation is rejected; and a failed reorder
-- leaves the prior order intact.

\set ON_ERROR_STOP on

begin;

insert into auth.users (id, instance_id, aud, role, email, encrypted_password,
  email_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data, is_super_admin)
values
  ('f7d00001-0000-4000-8000-000000000001', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'reorder_o@legiblelife.dev', 'x', now(), now(), now(),
   '{}'::jsonb, '{}'::jsonb, false),
  ('f7d00001-0000-4000-8000-000000000002', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'reorder_x@legiblelife.dev', 'x', now(), now(), now(),
   '{}'::jsonb, '{}'::jsonb, false);

insert into profiles (id, username, display_name) values
  ('f7d00001-0000-4000-8000-000000000001', 'reorder_owner', 'Reorder Owner'),
  ('f7d00001-0000-4000-8000-000000000002', 'reorder_x', 'Reorder Stranger');

insert into items (id, category, title, source) values
  ('f7d00002-0000-4000-8000-000000000001', 'movie', 'Reorder Item One', 'user_created'),
  ('f7d00002-0000-4000-8000-000000000002', 'movie', 'Reorder Item Two', 'user_created'),
  ('f7d00002-0000-4000-8000-000000000003', 'movie', 'Reorder Item Three', 'user_created');

insert into rankings (id, user_id, title, visibility)
values ('f7d00003-0000-4000-8000-000000000001', 'f7d00001-0000-4000-8000-000000000001',
        'Reorder Test List', 'public');

insert into ranking_items (ranking_id, item_id, position) values
  ('f7d00003-0000-4000-8000-000000000001', 'f7d00002-0000-4000-8000-000000000001', 1),
  ('f7d00003-0000-4000-8000-000000000001', 'f7d00002-0000-4000-8000-000000000002', 2),
  ('f7d00003-0000-4000-8000-000000000001', 'f7d00002-0000-4000-8000-000000000003', 3);

-- ---------------------------------------------------------------------------
-- P7d.1 — a valid permutation renumbers transactionally to unique+contiguous 1..n.
-- ---------------------------------------------------------------------------
do $$
declare
  p1 int; p2 int; p3 int; distinct_n int; max_p int; min_p int;
begin
  perform reorder_ranking(
    'f7d00001-0000-4000-8000-000000000001',
    'f7d00003-0000-4000-8000-000000000001',
    array['f7d00002-0000-4000-8000-000000000003',
          'f7d00002-0000-4000-8000-000000000001',
          'f7d00002-0000-4000-8000-000000000002']::uuid[]);

  select position into p3 from ranking_items where ranking_id='f7d00003-0000-4000-8000-000000000001' and item_id='f7d00002-0000-4000-8000-000000000003';
  select position into p1 from ranking_items where ranking_id='f7d00003-0000-4000-8000-000000000001' and item_id='f7d00002-0000-4000-8000-000000000001';
  select position into p2 from ranking_items where ranking_id='f7d00003-0000-4000-8000-000000000001' and item_id='f7d00002-0000-4000-8000-000000000002';
  if p3 <> 1 or p1 <> 2 or p2 <> 3 then
    raise exception 'P7d FAIL — reorder did not apply the new order (got item3=%, item1=%, item2=%)', p3, p1, p2;
  end if;

  select count(distinct position), max(position), min(position)
    into distinct_n, max_p, min_p
    from ranking_items where ranking_id='f7d00003-0000-4000-8000-000000000001';
  if distinct_n <> 3 or max_p <> 3 or min_p <> 1 then
    raise exception 'P7d FAIL — positions not unique+contiguous 1..n (distinct=%, max=%, min=%)', distinct_n, max_p, min_p;
  end if;
  raise notice 'P7d.1 PASS — valid permutation renumbers to unique+contiguous 1..n';
end $$;

-- ---------------------------------------------------------------------------
-- P7d.2 — a non-owner reorder is rejected and leaves the order intact.
-- ---------------------------------------------------------------------------
do $$
declare
  threw boolean := false; p3 int;
begin
  begin
    perform reorder_ranking(
      'f7d00001-0000-4000-8000-000000000002',  -- stranger
      'f7d00003-0000-4000-8000-000000000001',
      array['f7d00002-0000-4000-8000-000000000001',
            'f7d00002-0000-4000-8000-000000000002',
            'f7d00002-0000-4000-8000-000000000003']::uuid[]);
  exception when others then threw := true;
  end;
  if not threw then
    raise exception 'P7d FAIL — non-owner reorder was not rejected';
  end if;
  -- order from P7d.1 is intact (item3 still at position 1).
  select position into p3 from ranking_items where ranking_id='f7d00003-0000-4000-8000-000000000001' and item_id='f7d00002-0000-4000-8000-000000000003';
  if p3 <> 1 then
    raise exception 'P7d FAIL — failed reorder mutated the order (item3 now at %)', p3;
  end if;
  raise notice 'P7d.2 PASS — non-owner reorder rejected, order intact';
end $$;

-- ---------------------------------------------------------------------------
-- P7d.3 — a non-permutation (wrong size / duplicate / unknown id) is rejected.
-- ---------------------------------------------------------------------------
do $$
declare
  n_threw int := 0;
begin
  -- wrong size
  begin
    perform reorder_ranking('f7d00001-0000-4000-8000-000000000001','f7d00003-0000-4000-8000-000000000001',
      array['f7d00002-0000-4000-8000-000000000001','f7d00002-0000-4000-8000-000000000002']::uuid[]);
  exception when others then n_threw := n_threw + 1; end;
  -- duplicate id
  begin
    perform reorder_ranking('f7d00001-0000-4000-8000-000000000001','f7d00003-0000-4000-8000-000000000001',
      array['f7d00002-0000-4000-8000-000000000001','f7d00002-0000-4000-8000-000000000001','f7d00002-0000-4000-8000-000000000002']::uuid[]);
  exception when others then n_threw := n_threw + 1; end;
  -- unknown id (not a member)
  begin
    perform reorder_ranking('f7d00001-0000-4000-8000-000000000001','f7d00003-0000-4000-8000-000000000001',
      array['f7d00002-0000-4000-8000-000000000001','f7d00002-0000-4000-8000-000000000002','f7d00002-0000-4000-8000-0000000000ff']::uuid[]);
  exception when others then n_threw := n_threw + 1; end;

  if n_threw <> 3 then
    raise exception 'P7d FAIL — expected all 3 non-permutation reorders to reject, got % rejects', n_threw;
  end if;
  raise notice 'P7d.3 PASS — wrong-size / duplicate / unknown-id reorders all rejected';
end $$;

rollback;

\echo 'test-lists-reorder OK'
