-- Phase 6 schema assertions: the tsvector relevance columns + GIN indexes (0026)
-- and the four SECURITY DEFINER search_* functions (0027) exist after db:reset.
-- Backs ACCEPTANCE P6u (and the schema side of P6s). Pure existence checks;
-- behavior is proven by test-search-rls.sql / test-search-relevance.sql.

do $$
begin
  -- generated tsvector columns (0026)
  if not exists (select 1 from information_schema.columns where table_name='items' and column_name='search_tsv') then
    raise exception 'db-assert-search FAIL — items.search_tsv column missing';
  end if;
  if not exists (select 1 from information_schema.columns where table_name='rankings' and column_name='search_tsv') then
    raise exception 'db-assert-search FAIL — rankings.search_tsv column missing';
  end if;
  if not exists (select 1 from information_schema.columns where table_name='profiles' and column_name='search_tsv') then
    raise exception 'db-assert-search FAIL — profiles.search_tsv column missing';
  end if;

  -- the columns are GENERATED (auto-maintained), not plain columns
  if not exists (
    select 1 from information_schema.columns
    where table_name='items' and column_name='search_tsv' and is_generated = 'ALWAYS'
  ) then
    raise exception 'db-assert-search FAIL — items.search_tsv is not a GENERATED column';
  end if;

  -- tsvector GIN indexes (0026)
  if not exists (select 1 from pg_indexes where indexname='items_search_tsv_idx') then
    raise exception 'db-assert-search FAIL — items_search_tsv_idx missing';
  end if;
  if not exists (select 1 from pg_indexes where indexname='rankings_search_tsv_idx') then
    raise exception 'db-assert-search FAIL — rankings_search_tsv_idx missing';
  end if;
  if not exists (select 1 from pg_indexes where indexname='profiles_search_tsv_idx') then
    raise exception 'db-assert-search FAIL — profiles_search_tsv_idx missing';
  end if;

  -- the four search_* functions, all SECURITY DEFINER (0027)
  if not exists (select 1 from pg_proc where proname='search_people' and prosecdef) then
    raise exception 'db-assert-search FAIL — search_people() missing or not SECURITY DEFINER';
  end if;
  if not exists (select 1 from pg_proc where proname='search_lists' and prosecdef) then
    raise exception 'db-assert-search FAIL — search_lists() missing or not SECURITY DEFINER';
  end if;
  if not exists (select 1 from pg_proc where proname='search_titles' and prosecdef) then
    raise exception 'db-assert-search FAIL — search_titles() missing or not SECURITY DEFINER';
  end if;
  if not exists (select 1 from pg_proc where proname='search_places' and prosecdef) then
    raise exception 'db-assert-search FAIL — search_places() missing or not SECURITY DEFINER';
  end if;

  raise notice 'db-assert-search PASS — tsvector columns + GIN indexes + 4 SECURITY DEFINER search_* functions present';
end $$;

\echo 'db-assert-search OK'
