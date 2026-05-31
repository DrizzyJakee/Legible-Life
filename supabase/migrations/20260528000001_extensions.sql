-- 0001 — Required Postgres extensions for Legible Life.
-- Sourced from legible_life_agentic_context_v1_1.md §10 (Extensions).

create extension if not exists pgcrypto;
create extension if not exists pg_trgm;
