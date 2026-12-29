---
name: 08-crop-protection-ipm
tags: farming
when_to_use: Finds what attacks a crop. For example: "Something eats my plants." Biotic stress diagnosis and Integrated Pest Management (IPM) skill for agrostack. Couples weeds, insects, nematodes, and plant pathogens to crop physiology by damage mechanism, computes product-agnostic Economic Injury Levels (EIL), AUDPC, and hyperbolic weed yield loss, manages biotic-abiotic feedbacks (weeds/Striga before N, excess N x disease,…
license: MIT, see LICENSE. By Ariel Zajdband, from github.com/agronomist/agrostack (a0d5cf9). Changed for Hexlop.
---

# 08-crop-protection-ipm: Physiological Pest Coupling, Quantitative IPM Thresholds & Resistance Stewardship

Use this skill whenever diagnosing weeds, insects, nematodes, or foliar/root diseases as yield-reducing factors (`GATE-5`), separating biotic stress from water or nutrient shortages, computing Economic Injury Levels ($\text{EIL}$), disease progress ($\text{AUDPC}$), or weed yield loss, evaluating nutrition/residue $\times$ pest trade-offs, or checking resistance risk. **Strict `SAFE-6` boundary**: never state a pesticide or herbicide product, dose, tank mix, or pre-harvest/rainfast interval from memory—always refer chemical choices and rates to the local product label and a licensed adviser.

---

## 1. Physiological Damage-Mechanism Coupling

Couple every biotic stress to the crop physiological machinery in `01-crop-physiology-ecophys` and `02-soil-biogeochem-nutrition` by how it reduces yield ([doi:10.1094/Phyto-73-1581](https://doi.org/10.1094/Phyto-73-1581); see [`references/ipm_damage_and_scouting_guide.md`](references/ipm_damage_and_scouting_guide.md)):

1. **Stand Reducers** (damping-off, cutworms, wireworms, seedling beetles): Reduce established plant density $D_{\text{plants}}$ and widen plant-to-plant spacing $\text{CV}$, pushing dominated survivors toward the barrenness cliff in non-tillering crops.
2. **Light Stealers & Leaf-Area Consumers** (weeds, defoliators, necrotrophic leaf blights): Cut green $\text{LAI}$ and healthy-area duration ($\text{HAD}$), lowering intercepted $\text{PAR}$ and canopy photosynthesis.
3. **Assimilate Sappers & Root/Vascular Blockers** (aphids, phloem feeders, *Striga*, rusts, *Rhizoctonia*, *Fusarium*, nematodes): Divert photoassimilates or sever water/nutrient transport. **Classic misdiagnosis trap**: root pathogens and vascular parasites produce low $WUE_b$ and low tissue $\text{NNI}$ even when soil water and N are adequate—trigger `Attack the Premise` and inspect roots before adding fertilizer!
4. **Sink / Grain Consumers** (stem/ear borers, bollworms, *Fusarium* head blight, ergot): Directly destroy reproductive sinks (cutting $GN$ or $\text{HI}$) and create mycotoxin/food-safety risk.

---

## 2. Product-Agnostic Quantitative IPM Equations

1. **Economic Injury Level ($\text{EIL}$) & Action Threshold ($\text{ET}$)** ([doi:10.1146/annurev.en.31.010186.002013](https://doi.org/10.1146/annurev.en.31.010186.002013)):
   $$\text{EIL} = \frac{C}{V \cdot I \cdot D \cdot K}$$
   where $C$ is management cost ($\text{currency ha}^{-1}$), $V$ is crop market value ($\text{currency kg}^{-1}$), $I$ is injury per pest (injury units per pest density unit), $D$ is yield loss per unit injury ($\text{kg ha}^{-1}$ per injury unit), and $K \in (0, 1]$ is proportionate reduction in pest attack (efficacy). Intervene only when scouted pest density reaches the **Economic Threshold ($\text{ET} < \text{EIL}$)**, accounting for beneficial predator/parasitoid activity—never recommend calendar spraying.
2. **Disease Progress — Trapezoidal Area Under the Disease Progress Curve ($\text{AUDPC}$)**:
   $$\text{AUDPC} = \sum_{i=1}^{n-1} \frac{y_i + y_{i+1}}{2}\,(t_{i+1} - t_i)$$
   where $y_i$ is disease severity ($\%$ or proportion) at assessment day $t_i$. Use $\text{AUDPC}$ to compare cultivar resistance or management timing in on-farm trials.
3. **Weed Competition — Rectangular Hyperbola Yield Loss** ([doi:10.1111/j.1744-7348.1985.tb01567.x](https://doi.org/10.1111/j.1744-7348.1985.tb01567.x)) & **Critical Period for Weed Control ($\text{CPWC}$)**:
   $$Y_L \, (\%) = \frac{I \cdot d}{1 + (I / A)\,d}$$
   where $d$ is weed density ($\text{plants m}^{-2}$), $I$ is percent yield loss per weed as $d \to 0$, and $A \le 100$ is asymptotic maximum yield loss as $d \to \infty$ (both crop-, species-, and emergence-time-specific). Prioritize weed removal inside the early **Critical Period for Weed Control** (e.g., maize V2–V6; cereal emergence–tillering); late-emerging weeds rarely reduce current-season yield proportionally but replenish the weed seedbank.

---

## 3. Biotic $\times$ Abiotic Feedback Loops

1. **Weeds & Parasitic Weeds Before Fertilizer**: Broadcasting N into a heavily weeded or *Striga*-infested field feeds fast-growing weeds faster than the crop (or fails to remove root parasitism), collapsing $\text{AE}_N$ and smallholder $\text{VCR}$. Prioritize timely weeding, rotation/intercropping with trap or push-pull legumes (e.g., *Desmodium*, cowpea), and resistant cultivars before spending scarce cash on topdress N.
2. **Excess Early N $\times$ Canopy Microclimate & Foliar Disease**: Pushing lush early vegetative canopies ($\text{LAI}$ and $\text{SLN}$ high) increases canopy humidity, lodging, and susceptibility to biotrophic and hemibiotrophic foliar diseases (rusts, powdery mildew, rice blast, *Septoria*).
3. **Residue Retention $\times$ Stubble-Borne Inoculum**: While surface residue protects soil moisture and carbon (`RothC` in skill `02`), continuous monoculture over infected stubble multiplies inoculum for stubble-borne pathogens (*Fusarium* head blight in wheat-after-maize, gray leaf spot, tan spot). Break the cycle with non-host crop rotation and genetic resistance rather than relying on fungicide rescues.

---

## 4. Spatial Pattern Diagnosis, IPM Hierarchy & Resistance Stewardship

1. **Spatial Pattern First (Biotic vs. Nutrient/Abiotic)**:
   - **Discrete patches, expanding foci, field edges, wheel tracks, or wet low spots** with adequate soil test status point to root rots, nematodes, insect immigration, drainage, or application skips—**never prescribe broadcast fertilizer to fix a patchy biotic symptom**.
   - Confirm via physical scouting (root-wash, crown/stem split, leaf-underside count, sweep/whorl count) before acting.
2. **IPM Hierarchy**: Exhaust prevention first (**resistant cultivars $\to$ crop rotation / break crops $\to$ sowing-date escape & sanitation $\to$ mechanical/biological control & natural-enemy conservation**) before chemical intervention.
3. **Resistance Stewardship (`HRAC` / `FRAC` / `IRAC`)**:
   - Repeated single-mode-of-action spraying selects resistant weeds, fungi, and insects. **Never recommend doubling a pesticide/herbicide rate** to overcome survivors!
   - When control fails on a previously susceptible species, rule out spray-window/calibration errors first, collect confirmation evidence, integrate non-chemical tactics, and refer to a licensed adviser and product labels for mode-of-action group rotation.

---

## Stage-Gate Guardrails

- **`GATE-IPM-1`**: Never attribute a patchy, edge-concentrated, or spreading canopy symptom to uniform nutrient deficiency without scouting roots, crowns, stems, and foliage.
- **`GATE-IPM-2`**: Never recommend broadcast N fertilizer onto a heavily weed- or *Striga*-infested stand without addressing weed control first.
- **`GATE-IPM-3`**: Base pest intervention decisions on scouted density vs. $\text{EIL}/\text{ET}$ (and beneficial-insect presence), never on calendar dates or unconfirmed single-mode-of-action rate escalation.
- **`GATE-SAFETY`**: Strictly enforce [safety rules](shared/references/safety_rules.md), especially **`SAFE-6`**: never state a pesticide or herbicide product, dose, tank mix, or pre-harvest/rainfast interval from memory; refer to local product labels and a licensed adviser.
