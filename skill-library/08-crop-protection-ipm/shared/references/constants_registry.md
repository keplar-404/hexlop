# Constants Registry

Covers the main constants that drive rates and field decisions. It is not yet complete.

- `exact`: follows from definitions or stoichiometry.
- `published`: checked against the linked source, valid only in the stated range.
- `heuristic`: not verified against a source. Treat as a prior and calibrate locally. This does not mean it is wrong.

| ID | Where | Constant | Drives | Status | Source | Valid range |
|---|---|---|---|---|---|---|
| K01 | si_units | Oxide to element factors | all fertilizer rates | exact | IUPAC atomic weights | any |
| K02 | si_units | Unit and bushel conversions | all inputs | exact | unit definitions | stated test weight |
| K03 | 07 | Product rate from nutrient content | bag and row doses | exact | stoichiometry | stated grade |
| K04 | 02 | Maize critical N curve 3.4 W^-0.37 | N status | published | https://doi.org/10.1023/A:1004783431055 | irrigated maize, W 1-22 Mg/ha; 3.4 below 1 |
| K05 | si_units | Soil P regressions to Olsen-P (Mehlich-3 non-calcareous/calcareous, Bray-1 pH<7, Resin) | P rate | published | https://doi.org/10.1038/s41597-023-02022-4 | global datasets (n=59-436); >2x cross-study variation (doi:10.1016/j.geoderma.2021.115339), prefer local calibrations |
| K06 | 02 reference | Fertilizer recovery r_N, r_P, r_K by WRB soil group | N, P, K rates | heuristic | none given | regional priors; calibrate via omission trials |
| K07 | 02 reference | QUEFTS a and d internal efficiency envelopes (maize, rice, wheat, soybean, cassava) | N, P, K rates | published | https://doi.org/10.1016/0016-7061(90)90021-Z | crop- and HI-specific; see wrb_pedotransfer_and_quefts_priors.md for per-crop DOIs |
| K08 | 02 | Soil N supply coefficients 3.2 and 14.5 | N rate | heuristic | none given | unknown |
| K09 | 02 | Exploitable yield ceiling ~0.80 (75-85%) of Y_w or Y_p | N, P, K rates | published | https://doi.org/10.1016/j.fcr.2012.09.009 | well-managed rainfed and irrigated grain systems; diminishing returns above ~80% |
| K10 | 02 | N split 25-30 / 60-65 / 0-10 percent | N timing | heuristic | none given | depends on leaching, moisture and mineralization |
| K11 | 02 | Non-responsive soil SOC-clay rule and Al saturation thresholds | blocks NPK | heuristic | none given | unknown |
| K12 | 02 | Legume shoot-to-total-plant N factors (1.5 soybean, 2.0 chickpea, 1.4 other grain legumes) | N credit | published | https://doi.org/10.1007/s11104-008-9668-3 | grain legumes in field isotope syntheses; crop- and stage-dependent |
| K13 | 06 | Value-cost ratio VCR >= 2.0 (>3.0-4.0 in high-risk zones) | purchase decision | published | https://doi.org/10.1017/S001447972200014X | smallholder rainfed fertilizer adoption in sub-Saharan Africa |
| K14 | 06 | Micro-dose benchmark: 1 bottle-cap (~4.5 g AN) per 3 maize plants (~17 kg N/ha) | smallholder rate | published | https://doi.org/10.1007/s10705-008-9200-4 | semi-arid Zimbabwe maize (>1,200 trials); kg/ha scales with plant/hill spacing |
| K15 | router | Data tier uncertainty multipliers 1.85 and 1.35 | uncertainty | heuristic | none given | unknown |
| K16 | 01 | Silking PGR barrenness (~1.0 g/plant/d maize, ~0.35 sunflower) and prolificacy (~6.0) thresholds | seeding rate | published | https://doi.org/10.2135/cropsci1999.0011183X0039000200026x | 31-d silking bracket in field maize (sunflower in doi:10.2135/cropsci2001.413748x); a1/b1 curvature is heuristic |
| K17 | 04 | Mean plant growth rate floor 1.45 g per plant per day | seeding rate | heuristic | none given | maize safety buffer above K16 |
| K18 | 05 | Atterberg plastic limit pedotransfer and 0.90 x PL workability ceiling | field entry | published | https://doi.org/10.1071/SR11174 | cohesive agricultural soils (89-soil dataset); 0.90 x PL optimum workability limit from doi:10.1016/S0167-1987(03)00046-1 |
| K19 | 05 | Penetrometer resistance 2000 kPa (2.0 MPa) LLWR root-impedance limit | tillage, rooting | published | https://doi.org/10.2136/sssaj1994.03615995005800060028x | LLWR mechanical-resistance limit; root elongation halved at 0.8-2.0 MPa (doi:10.1093/jxb/erq350) |
| K20 | 03 | LAI and soil water retrievals from optical and radar | zone and model inputs | heuristic | none given | site- and sensor-specific |
| K21 | 02 | N balance example references: NUE 0.50-0.90, output >80, surplus <80 kg N/ha/yr | N balance reading | published | https://www.eunep.com/wp-content/uploads/2023/12/NUE-Guidance-Document.pdf | illustrative example cropping system; not a local target |
| K22 | 02 | Mineral-associated organic C saturation 4.09 + 0.37 x (% particles < 20 um) | MAOM C ceiling | published | https://doi.org/10.1023/A:1004213929699 | uncultivated temperate and tropical soils; clay+0.5*silt approximation is heuristic |
| K23 | si_units | Other soil P/K extractant conversions (Mehlich-1, Bray-2, Colwell+PBI, CAL, K multipliers) | P and K rates | heuristic | none checked | screening priors only; calibrate locally |
| K24 | 02 | Multiplicative %Ndfa modifier formula (Olsen-P/12, S_N/120) | legume N fixation | heuristic | none given | qualitative screening prior; calibrate locally |
| K25 | 05 | Penetrometer power-law estimate Q_p = 180 x theta_v^-1.65 x rho_b^3.4 | rooting impedance | heuristic | none given | soil- and texture-specific; measure with cone penetrometer |
| K26 | 08 | Economic Injury Level EIL = C / (V x I x D x K) | pest action threshold | published | https://doi.org/10.1146/annurev.en.31.010186.002013 | product-agnostic IPM identity; requires local I, D, K |
| K27 | 08 | Weed yield-loss hyperbola Y_L = I*d / (1 + (I/A)*d) | weed control timing | published | https://doi.org/10.1111/j.1744-7348.1985.tb01567.x | species-, crop-, and emergence-time-specific I and A |
| K28 | 08 | Trapezoidal AUDPC disease progress integral | disease comparison | exact | numerical integration | ordered dated severity scores |
| K29 | 04 | Effective field capacity C_eff = v*w*E_f/10 and break-even area A_BE = F/(P_custom - V_ha) | machinery sizing and purchase | exact | geometry and accounting | P_custom > V_ha; state E_f explicitly |
| K30 | 05 | Expected net return across weather states E[NR] = sum(p_s * NR_s) | weather-risk decisions | exact | probability expectation | probabilities sum to 1; also check downside |
| K31 | 05 | Spray weather screening envelope (wind 1.0-4.5 m/s, Delta-T 2-8 degC) | spray drift and inversion | heuristic | none checked | screening prior; product label overrides per SAFE-6 |
| K32 | 01 reference | Crop cardinal temperatures, RUE_max, TE_ref, SPI, FE and GW_pot tables | phenology and yield ceiling | heuristic | none checked | cultivar- and environment-specific priors |
| K33 | 01 | Organ radiative heating (+0.22 SRAD u^-0.5) and root-clumping ESW discount kappa_root | heat risk and available water | heuristic | none given | empirical screening formulas; verify in field |
| K34 | 03 | Thermal CWSI non-water-stressed baseline (1.4 - 1.95 VPD, dry 5.5 degC) | crop water stress | heuristic | none checked | crop-, canopy-, and climate-specific |
| K35 | 05 reference | WRB preconsolidation stress sigma_p and post-harvest Q10 cold-chain tables | compaction and shelf life | heuristic | none checked | soil-state and cultivar-dependent priors |
