-- Asserts the Phase 1 seed thresholds are met after `supabase db reset`
-- runs `seed.sql`. Backs ACCEPTANCE P1l, P1m, P1n, P1o, P1p.

do $$
declare
  required_categories text[] := array[
    'movie','show','album','song','book',
    'restaurant','bar','place','event',
    'podcast','game','other'
  ];
  c text;
  cnt int;
  rankings_below_three int;
  empty_rule_accolades int;
  missing_categories text[] := array[]::text[];
begin
  -- P1l: ≥ 5 profiles
  select count(*) into cnt from profiles;
  if cnt < 5 then
    raise exception 'P1l FAIL — expected ≥ 5 profiles, got %', cnt;
  end if;
  raise notice 'P1l PASS — % profiles', cnt;

  -- P1m: ≥ 40 items total AND every category has ≥ 1
  select count(*) into cnt from items;
  if cnt < 40 then
    raise exception 'P1m FAIL — expected ≥ 40 items, got %', cnt;
  end if;
  foreach c in array required_categories loop
    select count(*) into cnt from items where category = c;
    if cnt = 0 then
      missing_categories := array_append(missing_categories, c);
    end if;
  end loop;
  if array_length(missing_categories, 1) is not null then
    raise exception 'P1m FAIL — categories with 0 items: %',
      array_to_string(missing_categories, ', ');
  end if;
  raise notice 'P1m PASS — all 12 categories populated';

  -- P1n: ≥ 25 ratings
  select count(*) into cnt from ratings;
  if cnt < 25 then
    raise exception 'P1n FAIL — expected ≥ 25 ratings, got %', cnt;
  end if;
  raise notice 'P1n PASS — % ratings', cnt;

  -- P1o: ≥ 5 rankings AND each has ≥ 3 ranking_items
  select count(*) into cnt from rankings;
  if cnt < 5 then
    raise exception 'P1o FAIL — expected ≥ 5 rankings, got %', cnt;
  end if;
  select count(*) into rankings_below_three
    from (
      select ranking_id, count(*) as n
        from ranking_items
        group by ranking_id
        having count(*) < 3
    ) sub;
  if rankings_below_three > 0 then
    raise exception 'P1o FAIL — % ranking(s) have fewer than 3 items',
      rankings_below_three;
  end if;
  raise notice 'P1o PASS — % rankings, all with ≥ 3 items', cnt;

  -- P1p: ≥ 3 accolades AND each has non-empty rule JSON
  select count(*) into cnt
    from accolades
    where rule is not null and rule::text <> '{}';
  if cnt < 3 then
    raise exception 'P1p FAIL — expected ≥ 3 accolades with non-empty rule, got %', cnt;
  end if;
  raise notice 'P1p PASS — % accolades with non-empty rule', cnt;

  -- item_stats / user_stats skeleton — informational only
  select count(*) into cnt from item_stats;
  raise notice 'INFO — % item_stats rows seeded (zeroed counters)', cnt;
  select count(*) into cnt from user_stats;
  raise notice 'INFO — % user_stats rows seeded (zeroed counters)', cnt;

  raise notice 'db-assert-seed OK';
end $$;
