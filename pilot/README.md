# ParcelCheck | Connected n8n pilot

Open [the local desk](http://127.0.0.1:5687/) and [the n8n editor](http://127.0.0.1:5686/). The editor may first ask you to create a local owner account. Keep it private. Never expose these ports, the simulator or the report to a tunnel or the internet. Use fictional data only. The local UI has no login and HTTP is loopback only.

## Start and show the pilot

[Watch the order desk walkthrough](ParcelCheck.webm). The recording shows the live local workflow with synthetic orders. The Spanish message demonstrates an address hold on an Egyptian test order. All outbound activity stays in the simulator.

On Windows with Node 24 and Docker Desktop running, open PowerShell at the repository root and run `./pilot/Start-ParcelCheck.ps1`. First launch needs internet to download the verified model files and container dependencies. It creates fresh secrets and seeds eight examples only when the desk is empty. The local containers restart with Docker unless explicitly stopped. If PowerShell execution policy blocks the script, use the individual commands below in an authorized environment.

## Present the workflow

1. Open the published ParcelCheck workflow in n8n. Show the two triggers, normalization, decision node and durable job handoff.
2. Open the desk. Click **New test order** and send **عايز اغير المقاس XL**. Watch the summary switch from L to XL and the revision advance. **Change size to M** works too.
3. Click **Confirm order**. Show the booking reference and the two provider attempts. The mock courier accepts the first request but simulates a lost acknowledgement. The retry recovers the same reference.
4. Filter **Review**. Show order 71044, which was confirmed but held because its address is incomplete. Switch to order 71046 for a Spanish rescheduling request.
5. State that this is a local integration pilot using synthetic data. No model accuracy, conversion uplift or cost savings have been measured.

![Pilot desk](preview.png)

## Reproduce from the repository root

Requires Node 24 and Docker Compose. Tested on Windows using n8n 3.5.6 and PostgreSQL 16.10. Compose pins the tested n8n image by digest because the adapter uses its bundled pg dependency. Set COD_IMAGE to override it. The local language service uses a separate Python container.

```powershell
./pilot/setup-model.ps1
node pilot/build.mjs
docker compose -f pilot/compose.yaml build ai
node pilot/guard-test.mjs
node pilot/test.mjs
node pilot/evaluate.mjs
docker compose -f pilot/compose.yaml up -d
```

The builder creates pilot/.env locally once. Keep it private, backed up separately and paired with the two persistent Docker volumes. Losing the encryption key or changing the database password without migration can break an existing setup. Never commit secrets. The workflow automatically imports and publishes once. Rebuilding the JSON does not overwrite workflow changes in an existing editor. Import and publish updates intentionally, keeping only one active pilot workflow.

Wait for http://127.0.0.1:5686/healthz/readiness to return OK, then seed a **fresh** installation with `node pilot/demo.mjs`. This issues genuine local HTTP requests using synthetic, signed payloads. The default block covers 71042–71049. On an existing installation use an unused block such as `node pilot/demo.mjs 20`. The script expects eight available IDs. The UI creates additional orders from a pool of 100. The optional Chromium check `py -3.14 pilot/check_ui.py` requires Playwright, the default eight seeds and two available numbers. It creates two additional test bookings. Run `py -3.14 pilot/record.py` to replace the walkthrough using two more test orders. On a running laptop the 30-second schedule will move pending orders to reminders and review even when the desk is closed.

To stop the pilot use `docker compose -f pilot/compose.yaml stop`. Resume with `docker compose -f pilot/compose.yaml up -d`. Do not remove the volumes if you want to retain the records. The offline environment can log n8n registry DNS errors. Check workflow availability with a local POST to /webhook/parcelcheck-tick on port 5686. This drains pending work.

## Boundaries and reliability

- The simulator ports are bound to 127.0.0.1 only. A fixed TCP relay connects them to the isolated network. Postgres and the internal load, commit and delivery endpoints have no published ports.
- The adapter checks signatures before parsing callbacks. It stores the event before returning success. The n8n worker reads up to 100 records. A version check prevents concurrent workers from committing conflicting snapshots. New jobs and event acknowledgement commit in one transaction. Conflicts retry on the next tick. Provider receipts have unique keys. All provider operations are local database writes.
- The local provider accepts Shopify-shaped COD checkouts, Meta-style interactive replies, and a custom courier callback. It implements a narrow demo contract. Numbers use +1 202 555 0100–0199, a [reserved fictional range](https://www.nanpa.com/numbering/555-line-numbers), independently of the customer's language. The single demo SKU uses fixed prices and a small allowed size list. Addresses are checked for completeness only.
- [Multilingual E5 Small](https://huggingface.co/Xenova/multilingual-e5-small) runs in a private CPU container using ONNX Runtime. The workflow submits only incoming message text for semantic matching against labeled examples. Similarity values describe proximity to an example, not calibrated confidence. The initial character-based classifier handles opt-outs and proposes preliminary labels. E5 predictions pass through intent.js before rules.js. Missing model output routes text to review. Ambiguity, negations and questions require review, with explicit tests for selected phrasings. The examples and automated checks are synthetic and cannot establish real-world accuracy.
- In Review, an operator can enter a verified fictional address, size and quantity for a valid order. The order returns to Pending with a new revision and total. Stale buttons cannot approve it. This local operator form is unauthenticated and must remain private. Invalid catalog records, disputed orders and complex schedule changes still require manual work. The live dashboard counts orders ever confirmed, including orders waiting for a corrected quote.
- Local checks exercise signature rejection, duplicate checkouts, stale revisions, simultaneous button events, wrong sender, order holds, timeouts, opt-out, cancellations and delivery outcomes. The two-hour and six-hour thresholds are unit-tested with a virtual clock. Synthetic confirmations are not evidence of merchant outcomes.

## Optional future provider work

No external account is required for any demo or included test. The project contains no live WhatsApp sender. The following items describe a potential production integration.

Use a separate staging deployment. Do not forward public webhooks to this test harness.

1. Obtain a Shopify development store, app signing secret and least-privilege Admin API access for the approved store operations. Verify [Shopify webhook deliveries](https://shopify.dev/docs/apps/build/webhooks/verify-deliveries). Integrate actual order state, inventory, repricing, consent, cancellation and write-back.
2. Set up a [Meta WhatsApp developer app](https://developers.facebook.com/documentation/business-messaging/whatsapp/get-started), test sender, verified recipient you control, WABA ID, phone number ID, access token, app secret and webhook verification token. Use a dedicated HTTPS callback with [Meta verification](https://developers.facebook.com/docs/graph-api/webhooks/getting-started/), approved templates and opt-in records. Replace the simulated outbox with the real API and delivery callbacks. Never use fabricated numbers for external sends.
3. An optional hosted language service requires a provider project and API key. Evaluate on independent redacted samples in shadow mode. Keep final release deterministic. A courier sandbox needs a test account, credentials and its actual booking, lookup and callback contract.
4. Harden storage and operations. Replace the whole-store snapshot and unbounded message history with per-order transactions, indexed scheduled jobs and retention limits. Use least-privilege database roles, encryption, authenticated operator access, rate limits, consent and audit logs, backups, monitored retries and a dead-letter queue. Test concurrent cancellation, late delivery events, provider outages and recovery. Add authenticated agent ownership, rejection, scheduling and escalation controls. Verify store-specific reporting against actual outcomes. Do not enable production traffic until these checks pass.
