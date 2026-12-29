# IUSS WRB Reference Soil Group Pedotransfer & QUEFTS Recovery Priors

| WRB Reference Soil Group | P-Fixation Class | Fertilizer P Recovery $r_P$ | Fertilizer N Recovery $r_N$ | Fertilizer K Recovery $r_K$ | Dominant Mineralogy & Agronomic Constraint |
|---|---|---|---|---|---|
| `Ferralsol` | Very High | 0.12 | 0.50 | 0.55 | Kaolinite + hematite/goethite/gibbsite; low ECEC, high P sorption, $\text{Al}^{3+}$ toxicity at $\text{pH} < 5.2$. |
| `Andosol` | Extreme | 0.09 | 0.52 | 0.58 | Allophane/imogolite/ferrihydrite; bulk density $< 0.90\,\text{Mg m}^{-3}$, P retention $> 85\%$. |
| `Acrisol` | High | 0.15 | 0.48 | 0.52 | Low-activity clay argic horizon, low base saturation ($< 50\%$), subsoil $\text{Al}^{3+}$ root barrier. |
| `Lixisol` | Moderate | 0.22 | 0.50 | 0.55 | Low-activity clay with high base saturation; prone to surface crusting & slaking. |
| `Nitisol` | High | 0.16 | 0.55 | 0.60 | Deep shiny polyhedral structure, high free Fe oxides, favorable physical rooting despite P fixation. |
| `Vertisol` | Low-Moderate | 0.24 | 0.46 | 0.62 | Swelling 2:1 smectite ($> 30\%$ clay); narrow workability window between shrinkage cracks and plastic limit. |
| `Chernozem` / `Phaeozem` | Low | 0.28 | 0.60 | 0.65 | High-activity 2:1 clays, mollic horizon rich in Ca-humates and near-saturated MAOM. |
| `Luvisol` | Low | 0.26 | 0.58 | 0.62 | High-activity clay argic Bt horizon; temperate productive agricultural soils. |
| `Arenosol` | Very Low | 0.25 | 0.40 | 0.42 | Quartz sand ($> 70\%$ sand); very low PAWC and CEC, rapid $\text{NO}_3^-$ and $\text{K}^+$ leaching requiring split dosing. |
| `Calcisol` | High (Ca-P) | 0.16 | 0.52 | 0.60 | Secondary $\text{CaCO}_3$ accumulation ($\text{pH} > 7.6$); apatite precipitation and $\text{Zn}/\text{Fe}$ deficiency. |
| `Solonetz` | Moderate | 0.20 | 0.42 | 0.55 | Natric horizon with $\text{ESP} \ge 15\%$ (or $\ge 6\%$ in ASC Sodosol); dispersion requiring gypsum ($\text{CaSO}_4\cdot 2\text{H}_2\text{O}$). |

## QUEFTS Crop Internal Efficiency Envelopes ($a_i$: maximum accumulation, $d_i$: maximum dilution in $\text{kg grain or dry root kg}^{-1}\text{ uptake}$)

Note: The WRB recovery table above is a `heuristic` prior (`K06`); calibrate locally via omission trials. The crop $a_i, d_i$ envelopes below are `published` (`K07`) for the stated calibration datasets and depend on harvest index ($\text{HI}$):

| Crop & Calibration Scope | $a_N$ | $d_N$ | $a_P$ | $d_P$ | $a_K$ | $d_K$ | Published Source |
|---|---|---|---|---|---|---|---|
| Maize (*Zea mays*, tropical baseline, Kenya/Suriname) | 30 | 70 | 200 | 600 | 30 | 120 | [doi:10.1016/0016-7061(90)90021-Z](https://doi.org/10.1016/0016-7061(90)90021-Z) |
| Maize (*Zea mays*, high-yielding favorable/irrigated, up to $20\text{ Mg ha}^{-1}$) | 40 | 83 | 225 | 726 | 29 | 125 | [doi:10.1016/j.fcr.2010.05.006](https://doi.org/10.1016/j.fcr.2010.05.006) |
| Rice (*Oryza sativa*, irrigated Asia, 6 countries) | 42 | 96 | 206 | 622 | 36 | 115 | [doi:10.1016/S0378-4290(99)00031-3](https://doi.org/10.1016/S0378-4290(99)00031-3) |
| Wheat (*Triticum aestivum*, irrigated India) | 27 | 60 | 162 | 390 | 20 | 59 | [doi:10.1016/S0378-4290(02)00194-6](https://doi.org/10.1016/S0378-4290(02)00194-6) |
| Soybean (*Glycine max*, NE China, $0.8\text{--}4.5\text{ Mg ha}^{-1}$, $\text{HI} \ge 0.20$) | 10.5 | 20.6 | 65.6 | 289.6 | 30.4 | 162.7 | [doi:10.3390/agronomy9060310](https://doi.org/10.3390/agronomy9060310) |
| Cassava (*Manihot esculenta*, dry storage root, West Africa, $\text{HI}=0.50$) | 40.8 | 96.2 | 232.6 | 588.2 | 33.6 | 161.3 | [doi:10.1016/j.fcr.2015.10.005](https://doi.org/10.1016/j.fcr.2015.10.005) |
| Cassava (*Manihot esculenta*, dry storage root, West Africa, $\text{HI}=0.65$) | 61.6 | 148.1 | 332.5 | 778.4 | 47.3 | 215.9 | [doi:10.1016/j.fcr.2015.10.005](https://doi.org/10.1016/j.fcr.2015.10.005) |
