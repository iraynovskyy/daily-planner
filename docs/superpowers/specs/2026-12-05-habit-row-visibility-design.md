# Habit row visibility

Approved interaction: an eye-off button at the right of each habit row hides the entire row, including its name and checks, without leaving a gap. A small `Show hidden (n)` button above that category restores its rows in their existing order. Preserve the drag handle, highlight picker, typography and existing layout.

## Approaches

- Selected: eye-off at the right, with a category-level restore button.
- Alternative: minus on the row and plus to restore; less explicit about visibility.
- Rejected: presentation mode or a separate private section; these change the workflow unnecessarily.

## Scope and implementation choices

Apply to Month and Today, including mobile layouts. Remember hidden habit IDs in localStorage per user and browser, shared across dates. No database schema changes, deletion, deactivation or progress recalculation. Settings, exports and year statistics remain unchanged; this is row visibility, not access control. Existing timeline data remains unchanged.

Do not briefly reveal stored hidden rows during page load or HTMX replacement. Restore only the current category's rows. Handle unavailable or malformed storage in memory. Preserve keyboard focus when hiding or restoring. Keep existing English/Ukrainian translation patterns. Do not merge, push to main or deploy during this task.
