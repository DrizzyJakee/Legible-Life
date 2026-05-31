# SPEC: <feature-name>

## Problem
<one paragraph: what need does this feature address? what's broken or missing today?>

## Goals
- <outcome-focused bullets — what's true once shipped>

## Non-goals
- <explicitly out of scope; cheaper to write down than re-litigate>

## User stories
- As a <role>, I want <action>, so that <outcome>.

## Data model
<entities, fields with types, relationships, persistence layer (sqlite/postgres/files), validation rules>

## Interface
<public API: function signatures with type hints, CLI flags, HTTP routes, event shapes>

## Dependencies
- Libraries: <name + version constraint + why>
- Services: <external APIs, env vars, secrets>

## Observability
- Logs: <what's logged at info/warn/error>
- Metrics: <names + labels>
- Alerts: <conditions worth paging on, if any>

## Deployment
- Feature flag: <name, default state>
- Migration: <yes/no, reversible?>
- Rollback plan: <how do we undo>

## Out of scope / future work
- <deferred items so the next planner knows the trail>
