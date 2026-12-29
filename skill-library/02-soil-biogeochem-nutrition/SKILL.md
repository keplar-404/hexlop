---
name: 02-soil-biogeochem-nutrition
tags: farming, nutrition
when_to_use: Reads soil and feeding needs. For example: "My soil test is hard to read." Soil biogeochemistry, carbon saturation, multi-nutrient stoichiometry, Exploitable Yield Ceiling (Y_E = 0.80-0.85 * Y_w) & decomposed NUE (AE_N = RE_N * PE_N), ISFM non-responsive soil rehabilitation, NUANCES crop-residue/livestock mass balance & mechanistic Biological Nitrogen Fixation (BNF %Ndfa vs NHI), Water-Nitrogen Co-Limitation (C_WN),…
license: MIT, see LICENSE. By Ariel Zajdband, from github.com/agronomist/agrostack (a0d5cf9). Changed for Hexlop.
---

# 02-soil-biogeochem-nutrition: MAOM/POM, RothC, QUEFTS, NUE, ISFM/BNF & N Timing

Use this skill for all soil carbon modeling, WRB horizon interpretation, chemical extractant harmonization (Olsen, Bray-1/2, Mehlich-1/3, Resin-IAC, Colwell+PBI, CAL), Ecological Intensification & Nitrogen Use Efficiency ($\text{AE}_N = \text{RE}_N \times \text{PE}_N$), Integrated Soil Fertility Management (ISFM), Biological Nitrogen Fixation ($\text{BNF}$), and crop-livestock residue trade-offs (`NUANCES`), and quantitative nutrient recommendations in strict SI units.

---

## 1. Physical Soil Carbon Partitioning: MAOM vs. POM & Saturation

Total Soil Organic Carbon ($\text{SOC}$, $\text{g kg}^{-1}$) is physically split into:
- **Mineral-Associated Organic Matter ($\text{MAOM-C}$, $< 53\,\mu\text{m}$)**: Decadal-to-centennial residence time, protected by mineral sorption onto clay + fine silt surfaces. Subject to the **mineral saturation ceiling** fitted on uncultivated temperate and tropical soils ([doi:10.1023/A:1004213929699](https://doi.org/10.1023/A:1004213929699)):
  $$C_{\text{sat, MAOM}} \, (\text{g kg}^{-1}) = 4.09 + 0.37 \times (\%\text{ particles } < 20\,\mu\text{m})$$
  When the $<20\,\mu\text{m}$ fraction (clay + fine silt) is not measured directly, $\frac{\text{clay}_{\text{g/kg}} + 0.5 \times \text{silt}_{\text{g/kg}}}{10}$ is a heuristic approximation for USDA silt ($2\text{--}50\,\mu\text{m}$). As $\text{MAOM-C} / C_{\text{sat, MAOM}} \to 1.0$, marginal mineral stabilization efficiency drops toward zero:
  $$\eta_{\text{MAOM}} = \max\left(0.05, \; 0.45 \times \left(1 - \min\left(1.0, \frac{\text{MAOM-C}}{C_{\text{sat, MAOM}}}\right)\right)\right)$$
- **Particulate Organic Matter ($\text{POM-C}$, $> 53\,\mu\text{m}$)**: Labile structural plant fragments ($\text{POM-C} = \text{SOC} - \text{MAOM-C}$) with fast turnover ($1\text{--}5\text{ yr}$) that drive in-season nitrogen mineralization.

---

## 2. RothC-26.3 Five-Pool Turnover & `NUANCES` Residue Mass-Balance Gate

### A. Strict Stoichiometric Residue Ceiling & Livestock/Termite Off-Take
Never invent an arbitrary $3\text{--}5\text{ Mg C ha}^{-1}\text{ yr}^{-1}$ surface mulch input in RothC! On low-yielding or mixed crop-livestock farms, crop stover is scarce and faces competing demands for livestock fodder, communal dry-season grazing, fuel, and termite consumption (**"Heretics' View" of Conservation Agriculture**):
1. **Maximum In-Situ Crop Residue Carbon Input ($C_{\text{residue, max}}$, $\text{Mg C ha}^{-1}\text{ yr}^{-1}$)**:
   $$C_{\text{residue, max}} = 0.45 \times \left(\frac{Y_{\text{grain, kg/ha}}}{1000}\right) \times \left(\frac{1 - \text{HI}}{\text{HI}}\right) \times \left(1 - f_{\text{livestock\_fodder}} - f_{\text{fuel/termite}}\right)$$
2. **The Kraal/Boma Manure Loop**: When crop stover is fed to livestock ($f_{\text{livestock\_fodder}} > 0$), up to $35\text{--}45\%$ of ingested carbon (enriched in humified RPM/HUM and concentrated P/K/Ca/Mg) can be returned as **kraal/farmyard manure ($C_{\text{manure}}$, $\text{Mg C ha}^{-1}$)**, prioritized to rehabilitate degraded outfields.

### B. RothC-26.3 Five-Pool First-Order Kinetics
Active topsoil SOC stock ($\text{Mg C ha}^{-1} = \text{SOC}_{\text{g/kg}} \times d_{\text{m}} \times \rho_b \times 10$) decomposes across **DPM** ($k = 10.0\,\text{yr}^{-1}$), **RPM** ($k = 0.3\,\text{yr}^{-1}$), **BIO** ($k = 0.66\,\text{yr}^{-1}$), **HUM** ($k = 0.02\,\text{yr}^{-1}$), and inert **IOM** ($\text{IOM} = 0.049 \times \text{SOC}_{\text{Mg/ha}}^{1.139}$):
$$\Delta Y_i = Y_i \left(1 - \exp(-k_i \cdot a(T) \cdot b(\text{SMD}) \cdot c \cdot \Delta t)\right), \quad x = \frac{\text{CO}_2}{\text{BIO} + \text{HUM}} = 1.67 \left(1.85 + 1.60 \exp(-0.0786 \times \%\,\text{clay})\right)$$

---

## 3. Within-Farm Soil Fertility Gradients, Non-Responsive Soils & ISFM Rehabilitation Gate

Smallholder and mixed farms exhibit sharp within-farm fertility gradients created by decades of nutrient transfer toward the homestead:
1. **Classify Every Field into Three Responsiveness Archetypes**:
   - **Type 1 — Fertile Homefield (Infield)**: High $\text{SOC}$ ($> 15\text{ g kg}^{-1}$), Olsen-P $> 15\text{ mg kg}^{-1}$; requires only maintenance nutrient replacement.
   - **Type 2 — Responsive Mid-Field**: $\text{SOC}$ above critical threshold ($\ge 7\text{ g kg}^{-1}$ on sandy soils; $\ge 11\text{ g kg}^{-1}$ on clayey soils), $\text{Al}^{3+}\text{ sat} < 20\%$; delivers high Agronomic Efficiency ($\text{AE}_N \ge 20\text{ kg grain kg}^{-1}\text{ N}$).
   - **Type 3 — Non-Responsive Degraded Outfield ("Poverty-Trap Soil")**:
     Triggered whenever $\text{SOC}_{\text{g/kg}} < 0.008 \cdot \text{clay}_{\text{g/kg}} + 4.5$, or $\text{Al}^{3+}\text{ saturation} > 30\%$, or $\text{pH}_{\text{H}_2\text{O}} < 4.9$, or severe $\text{Zn}/\text{B}/\text{Mo}$ deficiency or surface crusting exists.
2. **ISFM Rehabilitation Gate**:
   - On a **Type 3 Non-Responsive Outfield**, applying standard broadcast mineral NPK alone produces $\text{AE}_N < 8\text{ kg grain kg}^{-1}\text{ N}$ and negative financial return!
   - **Mandatory ISFM Prescription**: Block high-rate mineral N until combined with:
     1. **In-furrow / planting-hill organic manure or compost ($1.5\text{--}3.0\text{ Mg dry matter ha}^{-1}$)** to restore microbial buffering, water infiltration, and micronutrients.
     2. **Targeted liming** to drop $\text{Al}^{3+}\text{ saturation} < 15\%$.
     3. **P-fertilized, inoculated grain or dual-purpose legumes** (pigeonpea, cowpea, groundnut, promiscuous/inoculated soybean).

---

## 4. Mechanistic Biological Nitrogen Fixation ($\text{BNF}$) & Net Soil N Credit

Never assume legumes automatically fix $75\%$ of their N demand or always leave positive N in the soil! Compute symbiotic $\text{N}_2$ fixation and net residue N credit mechanistically:

1. **Percentage of N Derived from the Atmosphere ($\%\text{Ndfa}$)**:
   Nitrogenase requires $16\text{ ATP}$ per $\text{N}_2$ molecule (demanding adequate **Olsen-P $\ge 12\text{ mg kg}^{-1}$**), **Molybdenum ($\text{Mo}$)** and **Iron ($\text{Fe}$)** cofactors (locked up when $\text{pH}_{\text{H}_2\text{O}} < 5.0$), compatible *Rhizobium* / *Bradyrhizobium* nodulation, and low-to-moderate mineral soil nitrate. As a qualitative `heuristic` screening prior (`K24`):
   $$\%\text{Ndfa} = \%\text{Ndfa}_{\max} \times \min\left(1.0, \; \frac{P_{\text{Olsen}}}{12.0}\right) \times f_{\text{pH/Mo}}(\text{pH}) \times f_{\text{inoc}} \times \max\left(0.20, \; 1.0 - \frac{S_{N,\text{mineral}}}{120.0}\right)$$
   where $\%\text{Ndfa}_{\max} \approx 80\%$ for soybean/faba bean/lupin/pigeonpea/lablab, $70\%$ for groundnut/cowpea/chickpea, and **$40\%$ for common bean (*Phaseolus vulgaris*)**.
2. **The Net Soil Nitrogen Balance Paradox ($\text{NHI}$ vs. $\%\text{Ndfa}$)**:
   High-yielding modern soybean varieties export $80\text{--}85\%$ of shoot N in the harvested grain (**Nitrogen Harvest Index $\text{NHI} \approx 0.80\text{--}0.85$**). Using published shoot-to-total-plant N multipliers $f_{\text{BG}}$ to include belowground root and nodule rhizodeposition ($f_{\text{BG}} = 1.5$ for soybean, $2.0$ for chickpea, $1.4$ for other grain legumes; [doi:10.1007/s11104-008-9668-3](https://doi.org/10.1007/s11104-008-9668-3); or $1.30$ as a conservative lower bound), the **Net Soil N Credit ($\Delta N_{\text{legume}}$, $\text{kg N ha}^{-1}$)** left for the following cereal crop is:
   $$\Delta N_{\text{legume}} \, (\text{kg N ha}^{-1}) = N_{\text{shoot}} \times \left[f_{\text{BG}} \times \left(\frac{\%\text{Ndfa}}{100}\right) - \text{NHI} - (1 - \text{NHI}) \cdot f_{\text{stover\_removed}}\right]$$
   - **Critical Insight**: If $\frac{\%\text{Ndfa}}{100} < \frac{\text{NHI}}{f_{\text{BG}}}$ (e.g., $\%\text{Ndfa} < 55\%$ in an $\text{NHI} = 0.82$ soybean crop at $f_{\text{BG}} = 1.5$, or $< 63\%$ under the conservative $1.30$ lower bound, or whenever legume haulms are carried off for livestock fodder $f_{\text{stover\_removed}} > 0.5$), **$\Delta N_{\text{legume}} < 0$ — the legume mined net soil N!** To build soil N on smallholder farms, use **low-NHI dual-purpose / long-duration legumes** (pigeonpea, mucuna, lablab, leafy cowpea/soybean varieties with $\text{NHI} \le 0.55$) and supply basal P!

---

## 5. Exploitable Yield Ceiling ($Y_E$), Labile $S_N$ Synchrony & Decomposed $\text{NUE}$

1. **Exploitable Yield Ceiling ($\approx 80\%$ of $Y_p$ or $Y_w$, [doi:10.1016/j.fcr.2012.09.009](https://doi.org/10.1016/j.fcr.2012.09.009))**:
   In well-managed intensive systems, attainable yields plateau around **$75\text{--}85\%$ (typically $80\%$)** of $Y_p$ or $Y_w$ due to diminishing marginal returns above $\sim 80\%$:
   $$Y_{\text{target}} \le Y_E = \begin{cases} 0.85 \times Y_p & \text{in precision-irrigated Tier 3 systems} \\ 0.80 \times Y_w & \text{in rainfed systems} \end{cases}$$
2. **Labile Pool ($S_N$) Synchrony**:
   $$S_N \, (\text{kg N ha}^{-1}) = 3.2 \cdot f_N(\text{pH}) \cdot \text{MAOM-C}_{\text{g/kg}} + 14.5 \cdot a(T) \cdot b(\text{SMD}) \cdot \text{POM-C}_{\text{g/kg}} + \max(0, \Delta N_{\text{legume}}) + N_{\text{manure}} + N_{\text{irrig}}$$
3. **Multiplicative Decomposition of Agronomic Efficiency ($\text{AE}_N = \text{RE}_N \times \text{PE}_N$)**:
   $$\text{AE}_N = \underbrace{\frac{U_{+N} - U_{0N}}{F_N}}_{\text{Recovery Efficiency } (\text{RE}_N)} \times \underbrace{\frac{Y_{+N} - Y_{0N}}{U_{+N} - U_{0N}}}_{\text{Physiological Efficiency } (\text{PE}_N)}$$

---

## 6. QUEFTS Stoichiometry, Co-Limitation ($C_{\text{WN}}$) & Phasic N Split

1. **QUEFTS Coupled N-P-K**: Harmonize extractants to **Olsen-P** and **$\text{NH}_4\text{OAc}$-K**, compute $S_P, S_K$, and solve $\text{Rate}_i = \max(0, (U_i - S_i)/r_i)$ at $Y_{\text{target}} \le Y_E$.
2. **Allometric $\text{NNI}$ & Water–Nitrogen Co-Limitation**: $\%N_c = a W^{-b}$, $\text{NNI} = \%N / \%N_c$, and $C_{\text{WN}} = 1 - |S_W - S_N|$.
   - **Maize critical curve** (shoot dry matter $W$, $\text{Mg ha}^{-1}$; fitted on irrigated maize, [doi:10.1023/A:1004783431055](https://doi.org/10.1023/A:1004783431055)): $\%N_c = 3.4\,W^{-0.37}$ for $1 \le W \le 22$; hold $\%N_c = 3.4$ for $W < 1$. Do not extrapolate above $22$, and do not apply it to another crop.
   - **Needs two measurements**: shoot biomass and shoot N concentration. A tissue %N or a greenness index alone is not an NNI.
   - **Water first**: read low NNI together with water status. In wheat, curves built on well-watered crops overestimated N deficiency under water stress ([doi:10.3389/fpls.2018.00406](https://doi.org/10.3389/fpls.2018.00406)).
   - **Local calibration**: $\text{NNI} = 1$ is the curve, not a proven local yield target. Across US Midwest sites, the NNI at which tasseling-stage maize reached its yield plateau ranged from $0.62$ to $1.75$ ([preprint](https://www.preprints.org/manuscript/202307.0123/v1)).
   - **Status is not a dose**: NNI does not give a fertilizer rate. A rate also needs expected remaining biomass, soil N supply, recovery efficiency, weather and prices. State those inputs or say the rate cannot be derived.
3. **Phasic N Split**:
   - **Phase 1 ($\text{Sowing / Em--TS}$)**: $25\text{--}30\%$ of N + $100\%$ of banded P (plus in-hole manure on Type 3 soils).
   - **Phase 2 ($\text{GS30--GS31 Stem Elongation / V6--V10}$)**: $60\text{--}65\%$ of N (maximizes $\text{RE}_N$ and rescues F3/F4 florets).
   - **Phase 3 ($\text{Booting--Anthesis}$)**: $0\text{--}10\%$ of N (maintains stay-green $\text{SLN} \ge 1.5\text{ g N m}^{-2}$).

---

## 7. Field Nitrogen Balance (Input, Output, Surplus)

$$N_{\text{surplus}} = N_{\text{in}} - N_{\text{out}}, \qquad \text{NUE} = \frac{N_{\text{out}}}{N_{\text{in}}}, \qquad N_{\text{out}} = \sum \text{harvested dry or fresh mass} \times \text{N concentration on the same basis}$$

- All terms in $\text{kg N ha}^{-1}\text{ yr}^{-1}$. $N_{\text{in}}$: fertilizer, manure and other organic inputs, biological fixation, deposition, irrigation and seed. $N_{\text{out}}$: N removed in harvested products, including residue carried off.
- **List every input or output left out** or estimated. This NUE is not $\text{AE}_N$ or $\text{RE}_N$ (Section 5), which need an unfertilized reference.
- **Read all three together**: NUE, surplus and N output. A high NUE can come with low output.
- **Reference values** ([EU Nitrogen Expert Panel guidance](https://www.eunep.com/wp-content/uploads/2023/12/NUE-Guidance-Document.pdf)): the panel's example cropping system shows NUE $0.50\text{--}0.90$, N output $> 80$ and surplus $< 80$. These are **illustrative** and vary with soil, climate and farming system. Low NUE points to higher loss risk; very high NUE points to soil N mining.
- Surplus is not measured loss: soil N stocks can rise or fall. Prefer several years over one.

---

## Stage-Gate Guardrails

- **`GATE-SOIL-1`**: Fine-earth texture $\text{sand} + \text{silt} + \text{clay} = 1000 \pm 5\,\text{g kg}^{-1}$ and $\theta_{\text{wp}} < \theta_{\text{fc}} < \theta_{\text{sat}} \le 1 - \frac{\rho_b}{2.65} + 0.06$.
- **`GATE-SOIL-2`**: $\text{MAOM-C} \le 1.15 \times C_{\text{sat, MAOM}}$ and RothC crop residue input $C_{\text{residue}} \le C_{\text{residue, max}}$ after livestock/termite off-take (`NUANCES` mass-balance gate).
- **`GATE-SOIL-3`**: Bound QUEFTS target yield at **$Y_E = 0.80\text{--}0.85 \times Y_w$**, enforce **ISFM Rehabilitation Gate** on Type 3 Non-Responsive Outfields before recommending straight mineral NPK, and compute legume N credits via $\%\text{Ndfa}$ vs. $\text{NHI}$.
- **`GATE-SOIL-4`**: Never convert NNI into an N rate without the extra inputs listed in Section 6, and never report N deficiency from NNI without stating the crop's water status (or that it is unknown).
- **`GATE-SAFETY`**: Apply the [safety rules](shared/references/safety_rules.md) before giving any rate, product or machine setting.
- **`GATE-SOIL-5`**: Report an N balance with its omitted terms, and never present the example reference values as local targets or legal limits.
