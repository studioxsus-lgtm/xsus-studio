# XSUS Web V8 phase 4 — Advanced Inventory Engine

The owner-only Business dashboard/Inventory tab uses the existing catalogue and persistent operations store. It shows available, reserved and recorded physical stock (available + active pending/confirmed order quantities). These are server records, not a sensor or verified physical count.

- Receive positive units with a reference; adjust available stock to an exact quantity with a required reason. The server validates integers and the existing 1,000,000-unit available-plus-reserved maximum. A stale revision cannot overwrite stock; retries of the same recent request ID are idempotent.
- Configure a per-item alert threshold, including zero; clear it with an empty threshold. Low stock means available units at or below the threshold. Alerts are in the private dashboard, not emails or push notifications.
- Catalogue creation, actual quantity updates, deletion, receipts, corrections, order reservation, cancellation and fulfillment are captured atomically in the same store as stock. Confirmation moves pending to confirmed without changing the balance; fulfillment reduces recorded physical stock and cancellation returns available stock.
- History is bounded to the latest 150 movement rows; the omitted count is explicit. Legacy records without inventory metadata load without migration or fabricated history.
- Private stock history and thresholds are not part of generated website publication. Existing approved order pages use current stock and validate at checkout, while approved read-only catalogue content retains its existing publication snapshot contract.
- No online payments, suppliers contacted, external database, or changes to the other cores.

Tests cover exact stock arithmetic, duplicate/stale requests, overflow, order transitions, persistence after restart, owner/project isolation, public data privacy, actual HTTP order flow, private preview and UI controls in EN/SQ/FR.
