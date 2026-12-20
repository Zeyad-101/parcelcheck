# ParcelCheck | When a “yes” changes the order

**Independent AI automation portfolio project**

**Tools** · n8n, PostgreSQL, Docker, JavaScript, Python, ONNX Runtime and multilingual E5

[Watch the walkthrough](../pilot/ParcelCheck.webm) · [Open the browser demo after downloading](../demo.html)

## The problem

An apparel store needs to decide which cash-on-delivery orders can ship. A reply like “Yes, but change the size to XL” expresses interest and changes the order. Treating the first word as approval could send the wrong item.

I built ParcelCheck to keep customer confirmation, dispatch readiness and delivery outcome separate. The system handles Egyptian Arabic, English and Spanish examples. It runs locally with fictional orders, so anyone can explore the decisions without a WhatsApp account.

## Three decisions that shaped the build

**Keep the model away from shipment authorization.** I used a local embedding model to compare replies with labeled examples. A high similarity score can still be wrong. In testing, the Spanish phrase “no cambiar talla a XL” resembled a size-change request. I added a negation check and a regression test that forces a high model score. The agent sees the exception, and the size stays unchanged.

**Tie approval to a specific quote.** Each edit creates a new revision. When a shopper presses a button from an earlier summary, the workflow records the stale response and leaves the current quote pending. An operator can resolve an address hold, but the customer still has to approve the revised order.

**Plan for an uncertain courier response.** A booking can succeed even if the caller sees a timeout. The test courier deliberately drops the first acknowledgement. The retry recovers the original booking by order reference. This gives the demo a repeatable failure case.

## What the tests demonstrate

| Test | Observed behavior |
| --- | --- |
| Concurrent confirmation clicks | One simulated booking for the order |
| Incomplete address after confirmation | A review task and zero bookings until correction and fresh approval |
| Agent changes quantity from one to two | A revised total of 1,300 EGP and a new approval request |
| Two hours and six hours without a reply | One reminder, then a call task |
| Missing model response | Text goes to review |
| Customer opts out | Further simulated messages are suppressed |

The separate 50-order replay produced 36 confirmed orders and 35 mock bookings. One confirmed order had an incomplete address. That difference is the point of tracking both figures. The dataset was constructed to exercise branches and does not measure business impact.

## What a real pilot would measure

I would compare matched order cohorts after delivery outcomes settle. I would track operator minutes per order, corrections before dispatch, refused deliveries, shipping costs and messaging fees. Before accepting customer traffic, the service would need live provider validation, authenticated operator access, retention controls, monitoring and representative language evaluation.

## Short portfolio description

I built a multilingual cash-on-delivery workflow in n8n that handles order edits, requests fresh approval and routes exceptions to an agent. A local AI model interprets customer replies, while PostgreSQL tracks decisions and retries. The interactive demo shows how the system handles stale confirmations, missing addresses and duplicate booking attempts using simulated storefront, messaging and courier events.
