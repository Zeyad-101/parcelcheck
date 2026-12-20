# ParcelCheck

**Multilingual cash-on-delivery order confirmation with n8n, PostgreSQL and local AI.**

A shopper writes “ايوه بس غير المقاس لـ XL” — “Yes, but change the size to XL.” Shipping the original order would be a mistake. ParcelCheck updates the quote, rejects the old confirmation button and waits for the shopper to approve the new size.

[**Try the interactive demo**](https://zeyad-101.github.io/parcelcheck-ai-automation/) · [49-second walkthrough](https://zeyad-101.github.io/parcelcheck-ai-automation/ParcelCheck.webm) · [Case study](portfolio/CASE-STUDY.md) · [Local setup](pilot/README.md) · [n8n workflow](pilot/workflow.json)

![ParcelCheck interactive order simulator showing a size change in Cairo](portfolio/preview.png)

## Try it without accounts

[Open the demo](https://zeyad-101.github.io/parcelcheck-ai-automation/) or download the repository ZIP, extract it, and open **demo.html** in a browser. No installation, API keys or WhatsApp connection required. GitHub's file viewer displays the HTML source.

| Scenario | What to try | Expected result |
| --- | --- | --- |
| Size change | Request XL, try the old button, confirm revision 2, then repeat the confirmation | One mock booking for XL |
| Missing address | Confirm the order, add the missing address, then confirm again | The store holds dispatch until the new quote is approved |
| No reply | Jump to two hours and then six hours | One reminder followed by a human call task |

The public demo uses preset replies and runs the same order rules as the n8n workflow in your browser. The [50-order report](https://zeyad-101.github.io/parcelcheck-ai-automation/report.html) is a separate, read-only replay. Both use synthetic data.

## Run the automation

The **local pilot** processes signed test events through a published n8n workflow. It runs a multilingual E5 model on CPU and stores order state, incoming events, outbound jobs and receipts in PostgreSQL. The simulated storefront, WhatsApp-style messages and courier stay local. No real WhatsApp messages are sent or shipments created.

With Node.js 24 and Docker Desktop running on Windows, open PowerShell in the extracted folder and run

```powershell
./pilot/Start-ParcelCheck.ps1
```

The first launch downloads model weights and container dependencies. Open the [order desk](http://127.0.0.1:5687/) and [n8n editor](http://127.0.0.1:5686/). Use fictional data only. The desk is unauthenticated and intended for localhost. [Setup, tests and limitations](pilot/README.md)

![Local n8n order desk showing customer messages and the store decision history](pilot/preview.png)

## How an order moves

```mermaid
flowchart LR
    A[Signed test event] --> B[(PostgreSQL inbox)]
    B --> C[n8n workflow]
    C -->|Free text| D[Local multilingual E5]
    D --> E[Validate intent and order revision]
    C -->|Button or timer| E
    E --> F{Decision}
    F -->|Edit| G[Revised quote]
    F -->|Unclear or incomplete| H[Agent review]
    H --> G
    G -->|New customer reply| A
    F -->|Current approval and usable address| I[(Booking job)]
    I --> J[Simulated courier]
```

- **Model boundaries.** The model suggests an intent. Deterministic rules check the sender, order revision and permitted actions. A free-text reply cannot authorize dispatch.
- **Retry handling.** Concurrent updates use a version check. Booking requests use a stable order reference. A simulated lost acknowledgement tests recovery without a second shipment.
- **Human review.** An agent can correct an address, size or quantity. The workflow recalculates the total and asks the shopper to approve the revised order.

## Verify and publish

```sh
npm run check
```

Node 24 is sufficient for this check. It rebuilds the exports and the public site, checks the synthetic replay, tests the order and intent rules, and verifies the public file list. No npm packages are required. The optional browser tests use Python Playwright with Chromium. Run `python portfolio/test.py` after the build. The [pilot guide](pilot/README.md) covers signed integration tests and AI dependencies.

For GitHub Pages, choose **GitHub Actions** as the Pages source, then run **Publish portfolio** manually from the default branch. The workflow publishes only the demo, report and video from `dist/`. Keep the local backend private. [GitHub Pages workflow documentation](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)

The project demonstrates simulated scenarios. It does not establish conversion gains, shipping savings, real-world classification accuracy or production readiness.
