---
name: group-rate-gauge
tags: hotel
when_to_use: Checks if a group price is good for the hotel. For example: "A group asks for a low price." Estimate what a competing hotel could plausibly offer for group or negotiated business (not its retail rate) by working back from its public retail rate and the OTA commission it avoids on a direct deal. Use when the user is quoting or negotiating a group or conference rate and wants a gauge of how low a competitor could…
license: MIT, see LICENSE. By Dhanuka Fonseka, from github.com/fonsekadhanuka92-dotcom/hotel-group-rate-gauge (8c3fed9). Changed for Hexlop.
---

# Group Rate Gauge

Estimates the group or negotiated rate a competing hotel could plausibly offer, for use when the user is quoting against that hotel or negotiating a group deal.

A rate shop answers "what is their retail rate right now?". This skill answers a different question: "what could they afford to give a group, given what selling the same room through an online travel agent (OTA) already costs them?"

**The output is directional, not a confirmed number.** Say this plainly in every output. Real group rates also depend on attrition terms, cut-off dates, food and beverage commitments and exclusivity, none of which a retail rate reveals. This skill gives the user a negotiating reference point, not a fact.

## Settings

Use these defaults unless the user gives different values. State the values used in every output.

| Setting | Default | Meaning |
|---|---|---|
| OTA commission | 15% | Share of the room rate the hotel pays an OTA |
| Conservative pass-through | 50% | Share of the commission saving passed to the client when the hotel holds firm |
| Aggressive pass-through | 70% | Share of the commission saving passed to the client when the hotel wants the business |
| Flexible uplift | 10% | Assumed gap between a non-refundable rate and the flexible rate, used only when no flexible rate is visible |
| Holding-rate threshold | Under 5% | Non-refundable gap that suggests the hotel is holding rate |
| Chasing-occupancy threshold | Over 10% | Non-refundable gap that suggests the hotel is chasing occupancy |

OTAs do not publish commission rates, and each hotel's rate is set in its own contract. The 15% default reflects the commonly reported standard rate. Where the competitor type is known, suggest a commission from this guide and let the user confirm it:

| Competitor type | Suggested commission |
|---|---|
| Large chain or brand-managed | 12% to 15% |
| Standard listing | 15% |
| Preferred or boosted listing | 18% |
| Independent relying heavily on OTA programmes | 20% or more |

These are indicative figures from industry reporting, not confirmed contract rates. If the user knows a hotel's real commission level or typical uplift, use that figure for that hotel and say so.

## Step 1: Get the retail rates

Ask the user for the hotel or hotels, the check-in and check-out dates, and the rates they have. Rates can come from any of these:

- **Rates the user pastes in** from their own rate shop or from public booking sites.
- **A rate the client has disclosed**, such as a quote from the competitor. Use it directly as the baseline in Step 2 and skip the rest of this step for that hotel.
- **A rate-search tool or connector**, if one is available in the session and the user asks for it.

Record the source of every rate. Never invent a rate. If no rate can be found for a hotel, say so.

## Step 2: Pick the baseline rate for each hotel

The baseline is the **lowest reliably confirmed public flexible rate** for one room for one night. It should be a rate the hotel is genuinely willing to accept.

- **Use flexible rates.** Prefer a free-cancellation rate from the hotel's own site or a major OTA.
- **Ignore outliers.** Discard a figure from a reseller or metasearch site that sits well below every other channel.
- **Never use a member-only rate.** Loyalty rates are closed rates that a group buyer cannot access.
- **Do not use rack rate.** An inflated published rate overstates the whole range.

If only non-refundable rates are visible, the flexible rate is hidden, not missing. Estimate it as the non-refundable rate plus the flexible uplift, and label it "estimated baseline".

If the hotel is sold out on every channel, write "No live baseline: use the last known rate or a comparable date". Do not fabricate one.

Where both rates are real figures, calculate the **non-refundable gap**:

```
NR gap = (lowest flexible - lowest non-refundable) / lowest flexible
```

Use the same room type for both where possible. Skip this calculation when the baseline is an estimate.

## Step 3: Apply the commission model

When a room sells through an OTA, the hotel keeps the rate less commission. A group booked direct pays no commission, so the hotel could go as low as that net figure and be no worse off. In practice hotels keep part of the saving as margin.

Calculate three figures for each hotel, where `c` is the commission:

| Figure | Formula | With default settings |
|---|---|---|
| Floor | `baseline x (1 - c)` | `baseline x 0.85` |
| Conservative estimate | `baseline x (1 - 0.5c)` | `baseline x 0.925` |
| Aggressive estimate | `baseline x (1 - 0.7c)` | `baseline x 0.895` |

- **Floor**: the commission-parity break-even. Show it for context and label it a theoretical bound, not a likely quote.
- **Likely range**: aggressive to conservative, lowest figure first. For a 1,000 baseline the range is 895 to 925.

## Step 4: Adjust with signals

The range is a starting point. Use the signals below to say where in the range the hotel is likely to land. Name each signal applied and its direction.

**Signals pointing to the aggressive end (deeper discount plausible):**

- The NR gap is over the chasing-occupancy threshold.
- The hotel's direct rate sits below its OTA rate.
- No channel shows a sold-out or low-availability message.
- The group is large.
- The lead time is long.
- The dates fall in a shoulder or low-demand period.

**Signals pointing to the conservative end (shallower discount plausible):**

- The NR gap is under the holding-rate threshold.
- Only suites or premium rooms are loaded on OTAs while standard rooms sell direct.
- Any channel shows sold-out or near-sold-out for the dates.
- Non-refundable rates are closed, or a special event rate is loaded at or near the flexible rate.
- The dates coincide with a major event the user has flagged.
- The lead time is short.
- The group is small.
- The property is brand-managed and may hold rate more firmly to protect brand pricing.

If the user has a local events calendar, check the dates against it. Otherwise ask whether the dates coincide with a known event.

## Output format

**Group Rate Gauge: [Hotel(s)], [check-in] to [check-out]**

*Commission assumption: [c]%. Ranges are directional estimates, not confirmed rates.*

| Hotel | Baseline (source) | Floor (context) | Likely group range | Signals applied | Confidence |
|---|---|---|---|---|---|
| [Competitor] | [rate] ([source]) | [rate] | [aggressive] to [conservative] | [signal and direction] | High / Medium / Low |

**Confidence** reflects how complete the rate data was for that hotel:

- **High**: several channels agreed and the baseline was a real flexible rate.
- **Medium**: one reliable channel, or an estimated baseline.
- **Low**: sold out everywhere, or only one weak source.

**What this means for your quote**

Write one to three sentences translating the gauge into a suggested position for the user's own quote. Offer it as input to the user's judgement, not as advice to undercut.

## Data boundary

- Work only from public retail rates and figures the user supplies.
- Do not send the user's rates, client names or quotes to any outside website or service.
- Do not store or log the estimate unless the user asks. If logging, record only raw retail rates, never the estimate.
