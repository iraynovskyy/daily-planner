# Habit Row Visibility Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Hide and restore complete habit rows using the approved right-hand eye control.

**Architecture:** A small browser module loads per-user visibility preferences before paint and maintains row visibility and category restore counts. Jinja partials supply localized controls; no persistence or calculation changes on the server.

**Tech Stack:** FastAPI, Jinja2, HTMX, vanilla JavaScript, localStorage, pytest and browser smoke checks.

**Spec:** `docs/superpowers/specs/2026-12-05-habit-row-visibility-design.md`

## Global Constraints

- Preserve the existing layout, checks, history and progress calculations.
- English code comments/documentation; English and Ukrainian UI.
- No schema change, merge to main or deployment.

## Review Focus

- Hidden rows stay hidden across reload, navigation and HTMX swaps.
- Restore is category-scoped and preserves row order and check values.
- Malformed/unavailable storage and a different user do not break the page.
- Mobile controls remain reachable during horizontal scrolling.
- Keyboard reordering skips invisible rows; keyboard focus survives hiding.

### Task 1: Implement and verify visibility

**Files:** new visibility JS and control partials; Month/Today/base templates; CSS; i18n; reorder.js; browser smoke script; README.

**Interfaces:** `data-habit-visibility` scopes a category, `data-hide-habit` marks a row button, `data-show-habits` restores a category. Storage key `planner:hidden-habits:<user_id>` contains an array of validated `id:created_at` identities, so reused SQLite IDs cannot inherit preferences.

- [x] Write and run a browser smoke test for complete row hiding, unchanged checks/progress, reload persistence, category restore and mobile controls; confirm it fails before implementation.
- [x] Implement the localized controls and browser state; keep controls hidden when JavaScript cannot initialize.
- [x] Verify browser behavior with real rendered pages, HTMX replacement, keyboard operation and storage failures.
- [x] Run the full pytest suite with UTF-8 enabled, Ruff checks and formatting checks.
- [x] Review the diff independently and capture local before/after screenshots.

## Execution notes

The user approved the interactive design and explicitly requested implementation. Continue directly without another approval round. Use the existing checkout on `codex/habit-row-visibility`.

Review fixes: reserve space for mobile controls with long names; key preferences by creation identity to avoid SQLite ID reuse; scroll keyboard focus into view. Each fix was verified with a browser regression that failed before the fix.
