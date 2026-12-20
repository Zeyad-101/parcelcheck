# ParcelCheck | When a “yes” changes the order

**E-commerce operations · Cash on delivery · Egypt, India and Spain**

[View the portfolio](https://zeyad-101.github.io/parcelcheck/) · [Try ParcelCheck](https://zeyad-101.github.io/parcelcheck/demo/) · [Watch the walkthrough](https://zeyad-101.github.io/parcelcheck/ParcelCheck.webm)

## The problem

An apparel store needs to decide which cash-on-delivery orders can ship. A reply like “Yes, but change the size to XL” expresses interest and changes the order. Treating the first word as approval could send the wrong item.

I built ParcelCheck to keep customer confirmation, dispatch readiness and delivery outcome separate. The system handles Egyptian Arabic, English and Spanish examples. It runs locally with fictional orders, so anyone can explore the decisions without a WhatsApp account.

## Three decisions that shaped the build

**Check the customer’s wording.** A customer might write “no cambiar talla a XL” to keep the original size. The phrase mentions XL, but changing the order would contradict the request. I added a check that routes this example to an agent without modifying the order.

**Tie approval to a specific quote.** Each edit creates a new revision. When a shopper presses a button from an earlier summary, the workflow records the stale response and leaves the current quote pending. An operator can resolve an address hold, but the customer still has to approve the revised order.

**Plan for an uncertain courier response.** A booking can succeed even if the caller sees a timeout. The test courier deliberately drops the first acknowledgement. The retry recovers the original booking by order reference. This gives the demo a repeatable failure case.

## What the tests demonstrate

| Test | Observed behavior |
| --- | --- |
| Concurrent confirmation clicks | One simulated booking for the order |
| Incomplete address after confirmation | A review task and zero bookings until correction and fresh approval |
| Agent changes quantity from one to two | A revised total of 1,300 EGP and a new approval request |
| Two hours and six hours without a reply | One reminder, then a call task |
| Unclear customer request | Text goes to review |
| Customer opts out | Further simulated messages are suppressed |

The separate 50-order replay produced 36 confirmed orders and 35 mock bookings. One confirmed order had an incomplete address. That difference is the point of tracking both figures. The dataset was constructed to exercise branches and does not measure business impact.

## What a real pilot would measure

I would compare matched order cohorts after delivery outcomes settle. I would track operator minutes per order, corrections before dispatch, refused deliveries, shipping costs and messaging fees. Before accepting customer traffic, the service would need live provider validation, authenticated operator access, retention controls, monitoring and representative language evaluation.
