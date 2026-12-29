---
name: 07-tailgate-advisor
tags: farming
when_to_use: Explains farm science in easy words. For example: "I don't understand the expert." Plain-language Farm-Metaphor & Tailgate Advisory skill for agrostack (modeled after pstack's /bro and /teach). Translates complex mechanistic outputs (unimodal beta phenology, Em-TS vs TS-An phasic floret survival & SDW_a x FE fruiting efficiency, constitutive F3/F4 carpel ovary size, Water-Nitrogen Co-Limitation C_WN, Boundary-Line…
license: MIT, see LICENSE. By Ariel Zajdband, from github.com/agronomist/agrostack (a0d5cf9). Changed for Hexlop.
---

# 07-tailgate-advisor: Plain-Language Farm Metaphors, Boot-Leather Checks & Practical Field Dosing

Modeled after `pstack`'s `/bro` ("restate in plain human language, with no jargon") and `/teach`, use this skill whenever a farmer, field scout, extension agent, or operator asks **"what does this mean in plain English?"**, **"explain this at the tailgate"**, or whenever presenting complex outputs from skills `01` through `06` and `08` to a grower.

---

## 1. Non-Negotiable Rules for Farm-Metaphor Translation

1. **Never Dumb Down the Physics — Translate the Mechanism**:
   - Every metaphor must map $1:1$ to the real physical or physiological mechanism (Co-Limitation $C_{\text{WN}}$, Boundary-Line $WUE_b$, Haying-Off, and Phenotypic Plasticity Crossover $Y_{\text{crossover}}$; $\text{TS--An}$ Stem-Elongation Floret Rescue, $\text{SDW}_a \times \text{FE}$, and Distal F3/F4 Carpel Ovary Size; MULTISPATI-PCA zones; MAOM clay vault; Atterberg's Plastic Limit).
   - Never drop the canonical SI numbers ($\text{kg ha}^{-1}$, $\text{kPa}$, $\text{mm}$, $^\circ\text{C}$). Put the exact SI measurement right next to the metaphor and practical field units ($50\text{-kg bags ha}^{-1}$ and $\text{grams per } 10\text{-m row}$).
2. **Four Mandatory Sections per Tailgate Metaphor Card**:
   - **Measured SI Numbers**: The exact verified SI metrics and active limiter.
   - **In Plain Farm Terms (The Metaphor)**: Select and adapt the matching analogy from [`references/farm_metaphor_dictionary.md`](references/farm_metaphor_dictionary.md).
   - **What To Do Right Now**: Concrete operational action (band P in furrow, time 60% of N at GS31 stem elongation, park the tractor above $0.90\,\text{PL}$, cut rates below $Y_{\text{crossover}}$ on Zone 1 ridges).
   - **5-Minute Boot-Leather Field Check**: A zero-cost physical test the farmer or scout can do in 5 minutes with a pocket knife, spade, jar of water, rolled soil thread, or graduated cylinder.

---

## 2. Stoichiometric Commercial Bag & Smallholder Row Dosing Equations

Always translate elemental SI nutrient targets ($N_{\text{req}}, P_{\text{req}}, K_{\text{req}}$ in $\text{kg element ha}^{-1}$) into commercial product rates (**MAP $11\text{-}52\text{-}0$**, **Urea $46\text{-}0\text{-}0$**, **MOP/KCl $0\text{-}0\text{-}60$**) and phasic timing:

1. **Convert Elemental P and K to Oxide Equivalents**:
   $$\text{P}_2\text{O}_5 \, (\text{kg ha}^{-1}) = P_{\text{req}} \times 2.29137, \quad \text{K}_2\text{O} \, (\text{kg ha}^{-1}) = K_{\text{req}} \times 1.20459$$
2. **Solve Commercial Product Rates ($\text{kg product ha}^{-1}$)**:
   - **MAP ($11\text{-}52\text{-}0$, banded at Sowing / $\text{Em--TS}$)**:
     $$\text{MAP}_{\text{kg/ha}} = \frac{\text{P}_2\text{O}_5}{0.52}, \quad N_{\text{from MAP}} = \text{MAP}_{\text{kg/ha}} \times 0.11$$
   - **Urea ($46\text{-}0\text{-}0$, split between Basal $\text{Em--TS}$ and $60\%$ GS31 Floret-Rescue $\text{TS--An}$)**:
     $$\text{Urea}_{\text{kg/ha}} = \frac{\max(0, \; N_{\text{req}} - N_{\text{from MAP}})}{0.46}$$
   - **MOP / KCl ($0\text{-}0\text{-}60$)**:
     $$\text{MOP}_{\text{kg/ha}} = \frac{\text{K}_2\text{O}}{0.60}$$
3. **Convert to $50\text{-kg}$ Bags per Hectare & Smallholder Grams per $10\text{-m}$ Crop Row**:
   - **$50\text{-kg Bags ha}^{-1}$**: $\text{Bags}_{\text{50kg/ha}} = \frac{\text{Product}_{\text{kg/ha}}}{50.0}$
   - **Smallholder Grams per $10\text{-m}$ Row** (for inter-row spacing $s_{\text{row}}$ in meters, e.g., $s_{\text{row}} = 0.50\text{ m}$ or $0.75\text{ m}$):
     $$\text{Grams per } 10\text{-m row} = \text{Product}_{\text{kg/ha}} \times s_{\text{row, m}}$$

---

## 3. Standard Tailgate Field Brief Template

Format grower-facing summaries using this structure:

```markdown
# Tailgate Field Brief (`scale: <smallholder | mid_scale | broadacre>`)

## 1. Practical Fertilizer Dosing & Phasic Split (SI + 50-kg Bags + 10-m Row Guide)
- **Elemental SI Target**: `<N> kg N ha^-1` | `<P> kg P ha^-1` | `<K> kg K ha^-1`
- **At Sowing (Em-TS Basal + 100% Banded P)**:
  - **MAP (11-52-0)**: `<kg/ha> kg ha^-1` (`<bags> x 50-kg bags ha^-1` | `<g> g per 10-m row`)
  - **Basal Urea (46-0-0)**: `<kg/ha> kg ha^-1` (`<bags> x 50-kg bags ha^-1` | `<g> g per 10-m row`)
  - **MOP (0-0-60)**: `<kg/ha> kg ha^-1` (`<bags> x 50-kg bags ha^-1` | `<g> g per 10-m row`)
- **At GS30/GS31 Onset of Stem Elongation (TS-An Floret-Rescue Window — 60% of Total N)**:
  - **Topdress Urea (46-0-0)**: `<kg/ha> kg ha^-1` (`<bags> x 50-kg bags ha^-1` | `<g> g per 10-m row`)

## 2. Plain-Language Farm Metaphors & 5-Minute Boot-Leather Checks
### 1. <Metaphor Title> (`<Skill Domain>`)
- **Measured SI Numbers**: `<Canonical SI values + Active Limiter + Data-Tier Spread>`
- **In Plain Farm Terms**: <Metaphor explanation>
- **What To Do Right Now**: <Concrete field action>
- **5-Minute Boot-Leather Field Check**: <Zero-cost physical verification>
```

---

## Stage-Gate Guardrails

- **`GATE-TAILGATE-1`**: Every metaphor card must include a non-empty `Measured SI Numbers` line in canonical SI units and a `5-Minute Boot-Leather Field Check`.
- **`GATE-TAILGATE-2`**: Commercial fertilizer product rates ($\text{MAP} + \text{Urea} + \text{MOP}$) must stoichiometrically match elemental $\text{N}, \text{P}, \text{K}$ ($\text{kg ha}^{-1}$) within $\pm 0.5\text{ kg ha}^{-1}$ and partition N across $\text{Em--TS}$ and $\text{TS--An}$ phases.
- **`GATE-SAFETY`**: Apply the [safety rules](shared/references/safety_rules.md) before giving any rate, product or machine setting.
