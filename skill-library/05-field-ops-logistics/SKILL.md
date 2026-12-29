---
name: 05-field-ops-logistics
tags: farming, logistics
when_to_use: Plans field work. For example: "Is the field dry enough to work?." Field operations, soil trafficability & Atterberg plastic limit workability windows, 2000 kPa (2.0 MPa) penetrometer root-impedance & LLWR gate, Capacitated Vehicle Routing Problem (CVRP) fleet routing, post-harvest Q10 cold-chain scheduling, peak-week labor & timeliness gate, and operational spray weather/inversion windows, workable field-days…
license: MIT, see LICENSE. By Ariel Zajdband, from github.com/agronomist/agrostack (a0d5cf9). Changed for Hexlop.
---

# 05-field-ops-logistics: Soil Trafficability, Penetrometer Impedance, Machinery VRP & Cold-Chain

Use this skill whenever checking whether a change fits the farm's busiest weeks, scheduling tillage, seeding, GS30/GS31 topdressing, spraying, or harvest operations across weather windows, diagnosing subsoil root impedance ($Q_p > 2000\text{ kPa}$) and biopore clumping, routing multi-field machinery or grain-cart fleets, or scheduling post-harvest precooling and cold chains.

---

## 1. Soil Trafficability, Atterberg Plastic Limit & $2000\text{ kPa}$ Penetrometer Gate

### A. Wet-End Compaction Gate: Atterberg Lower Plastic Limit ($\text{PL}$, $\% \, w/w$)
Entering a field when topsoil or upper subsoil moisture exceeds the **Lower Plastic Limit ($\text{PL}$)** causes plastic shear deformation, smearing, and irreversible pore collapse. Across cohesive agricultural soils (89-soil global dataset, [doi:10.1071/SR11174](https://doi.org/10.1071/SR11174); $\text{OM}_{\%} = 1.724 \times \text{SOC}_{\%}$, $\text{clay}_{\%} = \text{clay}_{\text{g/kg}}/10$; soils with $<10\%$ clay and low OM are typically non-plastic):
$$\text{PL} \, (\%) = 14.22 + 0.005 \times \text{clay}_{\%}^2 + 3.63 \times \text{OM}_{\%} - 0.048 \times \text{clay}_{\%} \times \text{OM}_{\%}, \quad w \, (\%) = \frac{\theta_v}{\rho_b} \times 100$$
For optimum workability of cohesive soils, the maximum safe gravimetric water content is **$0.90 \times \text{PL}$** ([doi:10.1016/S0167-1987(03)00046-1](https://doi.org/10.1016/S0167-1987(03)00046-1)):
- **`GO`**: $w \le 0.85 \times \text{PL}$ and tire contact stress $\sigma_{\text{contact}} \le \sigma_p$.
- **`CAUTION_LOW_PRESSURE_TRACK_OR_CTF_ONLY`**: $0.85 \times \text{PL} < w \le 0.90 \times \text{PL}$.
- **`NO_GO_COMPACTION_AND_SMEARING_HAZARD`**: $w > 0.90 \times \text{PL}$. Heavy wheeled machinery entry is **strictly blocked**.

### B. Dry-End Root Impedance Gate: $2000\text{ kPa}$ ($2.0\text{ MPa}$) Penetrometer Ceiling & Least Limiting Water Range ($\text{LLWR}$)
Wait-too-long drying on compacted or cohesive soils (`Luvisol`, `Acrisol`, `Solonetz`, `Planosol`, cohesive `Xanthic Ferralsol`) causes soil penetrometer cone resistance $Q_p$ ($\text{kPa}$) to surge as volumetric water content $\theta_v$ drops. When a field cone penetrometer reading is unavailable, an uncalibrated `heuristic` screening estimate (`K25`, strongly soil- and texture-specific) is:
$$Q_p \, (\text{kPa}) \approx 180 \cdot \theta_v^{-1.65} \cdot \rho_b^{3.4}$$
- **Root Elongation Restriction ($Q_p > 2000\text{ kPa}$)**: **$2000\text{ kPa}$ ($2.0\text{ MPa}$)** is the standard mechanical-resistance limit of the **Least Limiting Water Range ($\text{LLWR}$, [doi:10.2136/sssaj1994.03615995005800060028x](https://doi.org/10.2136/sssaj1994.03615995005800060028x))**; root elongation in repacked soils is typically halved by **$0.8\text{--}2.0\text{ MPa}$** ([doi:10.1093/jxb/erq350](https://doi.org/10.1093/jxb/erq350)), restricting active roots to existing biopores and cracks (**root clumping**) and stranding $30\text{--}50\%$ of laboratory $\text{PAW}$ inside dense clay peds.
- **Tillage Friability Window**: Primary/biological subsoiling or strip-tillage must be scheduled inside the friable moisture envelope **$0.60 \times \text{PL} \le w \le 0.85 \times \text{PL}$** (below $0.60\,\text{PL}$, draft force and fuel consumption surge while shattering large clods; above $0.90\,\text{PL}$, shanks smear slots rather than fracturing compaction pans).

---

## 2. Capacitated Vehicle Routing Problem (CVRP) for Field & Harvest Fleet Logistics

For a fleet of harvesters, sprayers, or tender vehicles servicing $M$ spatially dispersed parcels or unload waypoints from a central depot $(x_0, y_0)$:
1. **Pairwise Savings Heuristic Construction**:
   - Compute pairwise Euclidean/road distances $d_{ij}$ ($\text{km}$) and savings $s_{ij} = d_{0i} + d_{0j} - d_{ij}$.
   - Sort pairs $(i, j)$ descending by $s_{ij}$ and merge routes $[0 \to \dots \to i \to 0]$ and $[0 \to j \to \dots \to 0]$ whenever merged payload satisfies $\sum_{k \in \text{route}} q_k \le C_{\max}$ ($\text{kg}$) and shift duration $\le T_{\max}$ ($\text{hr}$).
2. **2-Opt Intra-Route Refinement**:
   - Iteratively reverse sub-segments $[i \dots j]$ inside each route whenever $\Delta d < 0$ to eliminate route crossings and deadhead transit.

---

## 3. Post-Harvest $Q_{10}$ Respiration & Cold-Chain Precooling Kinetics

Perishable produce and high-moisture grain lose marketable shelf life exponentially with field heat according to the $Q_{10}$ temperature quotient ($Q_{10} \in [2.0, 3.2]$ in [`references/trafficability_and_q10_coldchain_specs.md`](references/trafficability_and_q10_coldchain_specs.md)):
$$\text{Acceleration Factor } A_{Q_{10}} = Q_{10}^{\frac{T_{\text{ambient}} - T_{\text{cold}}}{10}}, \quad \text{Shelf-Life Lost (days)} = \frac{\Delta t_{\text{delay, hr}} \times A_{Q_{10}}}{24.0}$$
$$\text{Remaining Shelf Life (days)} = \max\left(0, \; L_{\text{nominal}}(T_{\text{cold}}) - \text{Shelf-Life Lost}\right)$$

---

## 4. Peak-Week Labor & Timeliness Gate

A practice that pays per hectare can still fail if it adds work in a week that is already full. For every recommended change:

1. **Name the week(s)** in which it adds or removes work (including trucks, machines and hired crews).
2. **Hours**: $H_{\text{need}} = H_{\text{current}} + \Delta h_{\text{ha}} \times A$, compared with $H_{\text{available}}$ in that same week. $\text{Shortfall} = \max(0, H_{\text{need}} - H_{\text{available}})$.
3. **Cost of lateness**: $C_{\text{late}} = d_{\text{late}} \times \Delta Y_{\text{day}} \times A_{\text{late}} \times P_{\text{crop}}$, with days late, yield loss per day ($\text{kg ha}^{-1}\text{ d}^{-1}$) and affected area taken from local data. Never invent $\Delta Y_{\text{day}}$; if it is unknown, say so.
4. **Displaced task**: say which operation slips, and subtract its lateness cost from the practice's benefit.

---

## 5. Operational Weather Windows, Spray Drift & Probabilistic Forecast Risk

1. **Spray Weather & Surface-Inversion Gate (`heuristic` screening envelope `K31`; product label overrides per `SAFE-6`)**:
   - **Wind speed**: Acceptable screening range is **$1.0\text{--}4.5\text{ m s}^{-1}$** ($3.6\text{--}16\text{ km hr}^{-1}$). **Block spraying in dead calm ($< 1.0\text{ m s}^{-1}$)** around dawn/dusk/night when surface thermal inversions suspend fine droplets and carry them off-target for kilometers, and block in high gusts ($> 5.5\text{ m s}^{-1}$).
   - **Delta-T ($\Delta T = T_{\text{dry}} - T_{\text{wet}}$)**: Acceptable screening window is **$2\text{--}8^\circ\text{C}$**. Below **$2^\circ\text{C}$**, stagnant humid air signals high inversion/drift or runoff risk; above **$10^\circ\text{C}$**, rapid droplet evaporation shrinks spray droplets into driftable fines.
   - **Rainfastness**: Check short-term radar/forecast rain against the product label's rainfastness interval (never guess a product's rainfast hours from memory per `SAFE-6`).
2. **Workable Field-Days Sizing Gate**:
   $$D_{\text{req}} = \frac{A}{C_{\text{eff}} \cdot h_{\text{day}}}$$
   Compare required machine days $D_{\text{req}}$ against the **80th-percentile (dry-enough) workable-day count** for that calendar window—never against the *average* year, which leaves the farm late in 1 of every 2 seasons.
3. **Probabilistic Weather & Seasonal Forecast Decisions**:
   - Treat forecasts beyond $7\text{--}10\text{ days}$ and seasonal outlooks (e.g., ENSO rainfall terciles) as **probabilities, never deterministic point values**.
   - Evaluate input decisions across weather states $s$ with probabilities $p_s$ ($\sum p_s = 1$):
     $$E[\text{NR}] = \sum_s p_s \cdot \text{NR}_s$$
     and report **downside loss** in the dry/adverse state (checking smallholder cash ceiling & $\text{VCR}$). Whenever possible, defer weather-sensitive inputs (e.g., Phase-2 GS31/V6 N split) until in-season soil moisture is observed rather than locking in upfront rates on a noisy seasonal outlook.

---

## Stage-Gate Guardrails

- **`GATE-OPS-1`**: Never approve heavy wheeled machinery entry (`machinery_entry_approved = True`) when gravimetric soil water content exceeds $0.90 \times \text{PL}$ (or when the **3-mm Hand Thread Test** holds together without crumbling).
- **`GATE-OPS-2`**: Flag subsoil root-clumping & mechanical impedance whenever cone penetrometer resistance $Q_p > 2000\text{ kPa}$ ($2.0\text{ MPa}$) in the top $50\text{ cm}$ at field capacity.
- **`GATE-OPS-3`**: Every CVRP route must satisfy $\sum_{i \in \text{route}} q_i \le C_{\max}$ ($\text{kg}$), total route time $\le T_{\max}$ ($\text{hr}$), and cold-chain precooling delay must keep field-heat respiration loss below $15\%$ of nominal shelf life.
- **`GATE-OPS-4`**: Do not call a practice feasible without peak-week hours needed and available. If they are unknown, ask for them or mark labor feasibility **untested**.
- **`GATE-OPS-5`**: Block spraying during thermal surface inversions (wind $< 1.0\text{ m s}^{-1}$ or $\Delta T < 2^\circ\text{C}$), excessive evaporation ($\Delta T > 10^\circ\text{C}$), high wind ($> 5.5\text{ m s}^{-1}$), or imminent rain inside the label's rainfastness window; never size machinery on average workable days alone or treat a $>10$-day weather forecast as deterministic.
- **`GATE-SAFETY`**: Apply the [safety rules](shared/references/safety_rules.md) before giving any rate, product or machine setting.
