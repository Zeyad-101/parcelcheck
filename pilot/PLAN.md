# ParcelCheck connected pilot

Local scope approved. Only synthetic records and local test providers. No live customer traffic.

- [x] Verify webhook signatures against raw bytes and persist accepted callbacks in PostgreSQL before acknowledging. Reject invalid signatures. Deduplicate redelivery.
- [x] Import and publish an n8n workflow with scheduled and immediate processing. Normalize orders and replies, classify text, apply guarded transitions, persist revisions and outbound jobs together.
- [x] Deliver through isolated test providers. Reconcile uncertain bookings by unique merchant reference. Verify concurrent events, sender binding, reminders, suppression, delivery and restart persistence.
- [x] Provide a repeatable demo, current report and operator runbook. Document gates for connecting accounts.

The approved replay remains independent. Use a single synthetic store and a serialized state snapshot for this small pilot. The service adapters handle transport, persistence and provider receipts. n8n owns order policy. Production work requires a separate load test, real API contract tests, operator authorization, retention, monitoring and key management.

## Customer replies and operator review

- [x] Run multilingual E5 on CPU with pinned weights, private networking and a verification script.
- [x] Gate proposals in n8n. Test negated requests, missing predictions and invalid attempts to release bookings.
- [x] Allow agent address, size and quantity corrections, with quote recalculation and fresh customer approval.
- [x] Test a live browser session and signed provider recovery. Package a captioned walkthrough and launcher.
- [ ] External deployment requires provider test accounts, real contract tests, secure operator access and the readiness work in README.md. This remains outside the local-only pilot.
