# Dealership finance basics

This file is about the store's own economics, not F&I (customer financing), which is covered in `sales.md`.

Note on numbers: NADA publishes average dealership sales, but the 2025 annual and 2026 midyear reports read for this library did not include department gross profit or net profit tables in the extracted text. So no gross margin or net margin benchmark is given here. Ask for the store's own financial statement.

## Gross profit versus net profit

- **Gross profit:** revenue minus the direct cost of what was sold (vehicle cost, parts cost, technician labor cost). Each department reports its own gross.
- **Net profit:** gross minus all operating expenses (salaries and commissions, advertising, rent, floorplan interest, technology, utilities, and overhead).
- **Why it matters:** Dealership debates often quote gross ("this adds $X gross") as if it were profit. A proposal that adds gross while adding more expense lowers net.
- **How to reason:** For any idea, ask: added gross, minus added variable expense (commissions often pay on gross), minus added fixed expense, equals added net.

## Operating expenses (opex)

- **Definition:** Ongoing costs to run the store. In dealerships the largest is usually people.
- **Sourced context:** NADA reports average weekly earnings at franchised dealerships of $1,934 in the first half of 2025 (total sample) and average annual payroll per new-vehicle dealership of $5.59 million at year-end 2025 (from BLS data). [S002] Average advertising per dealership was $586,246 in 2025. [S001]
- **Failure modes:** Treating software subscriptions as small because each is small; ignoring that variable pay rises with gross.

## Fully loaded staffing cost

- **Definition:** Wages or commission plus payroll taxes, benefits, training, turnover and hiring cost, tools, workspace, and management time.
- **Why it matters:** Comparing an AI tool or outsourced BDC to a hire using only base pay understates the hire's cost; comparing using only the tool's subscription understates the tool's cost (integration, oversight, exceptions handled by people).
- **How to reason:** Build both sides fully loaded, and count who handles the cases the tool cannot.

## Cash flow

- **Definition:** Cash in minus cash out over a period. Different from profit because of timing: contracts in transit, warranty claims awaiting payment, inventory bought before it is sold.
- **Why it matters:** A profitable month can still drain cash if inventory builds.
- **How to reason:** Ask when the cash goes out and when it comes back, not just the total.

## Floorplan cost

- **Definition:** Interest on the credit line (usually from a captive or bank lender) used to finance new and some used inventory. The store pays interest for every day a unit sits.
- **Why it matters:** Floorplan cost links finance to inventory turn. Higher days' supply means more interest. NADA reported new-vehicle days' supply of 51 domestic and 43 import at mid-2026. [S002] Manufacturers often provide floorplan assistance that offsets part of the cost.
- **Benchmarks:** no sourced floorplan rate is given here.
- **How to reason:** Aged units cost interest and lose value. Compare that daily cost against the price cut needed to move them.

## Capital expenditure (capex)

- **Definition:** Spending on long-lived assets: building expansions, new service bays, lifts, diagnostic equipment, facility image programs required by the manufacturer.
- **How to reason:** In service, capex that adds bays only pays off if there are technicians to staff them (see `fixed-ops.md`).

## Payback period and ROI

- **Payback:** months until cumulative added net cash equals the upfront cost.
- **ROI:** (added net profit over a period minus cost) divided by cost.
- **Failure modes:** Using gross instead of net; using vendor-supplied assumptions; ignoring ramp-up time and adoption; forgetting the cost of the customer experience going wrong (refunds, comebacks, lost retention).
- **How to reason:** Ask for a base case, a downside case, and the single assumption that, if wrong, kills the payback. Prefer small pilots with a measured result over a projection.

## Scale context

The average franchised dealership had about $76.6 million in total sales in 2025 (total U.S. $1.3 trillion across 16,990 dealers). [S001] Most owners are small groups: 90.5% of owners operated one to five stores in 2025. [S001] A cost that is trivial for a large group can matter to a single-point store.
