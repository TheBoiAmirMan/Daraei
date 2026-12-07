# Daraei architecture

Desktop: React → typed repository → Tauri commands → rusqlite → AppData/com.daraei.desktop/daraei.sqlite.
Development browser: the same repository and SQL migration, through a localhost-only Vite middleware backed by Node SQLite (.dev/daraei.sqlite). This middleware is never included in the production bundle. Browser preview is not a deployed web product.

Each domain entity has its own table with JSON payload and generated indexed relational keys. SQLite enforces foreign keys and unique months/snapshots. State commits are atomic, serialized, revision checked, and validated. Monthly records own immutable closing snapshots; quick balance updates never change them. Drafts are excluded from reports. Incomes share one table across all screens. Monthly totals edit dedicated aggregate rows, preserving individually entered incomes. Backdated edits recompute reports without overwriting current account balances.

Money: integer toman within a conservative safe bound (10^12 per input, 10^15 aggregate). UI accepts Persian/Arabic digits. No currency APIs. Jalali month keys YYYY-MM; previous month must exist and be finalized to estimate expenses. Missing months remain gaps.

Adjustment signed balance effects: loan received +, principal repaid −, money lent −, receivable collected +, valuation signed, external asset boundary signed, correction signed; internal transfer 0. Expense = opening + received income + signed adjustments − closing. Savings = income − expense. Interest is an expense, not a principal adjustment. Debts/payments do not silently change balances or create adjustments: the UI explicitly explains that month-end values/adjustments must include their cash effect.

Net worth = all managed account values + receivables − liabilities, excluding obligations flagged already represented in account values. Inactive accounts retain their value and history until explicitly set to zero; only active, liquid, opted-in accounts count as spendable. Protected reserve applies only within spendable accounts. Commitments are explicit, not automatically the full outstanding debt. Purchase simulation never mutates balances.

Restore: validate version, complete shape, integer limits, IDs, references, totals and unique constraints; preview; explicit confirmation; backup current state to AppData/backups; replace inside one transaction. Failure rolls back. Automatic local backups run after successful commits when enabled; failure is surfaced without claiming the commit failed. JSON and local SQLite files are unencrypted. CSV export neutralizes formula injection. No remote permissions, authentication, telemetry or network features.
