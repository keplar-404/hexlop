# Safety Rules: When Not to Recommend

These rules override every recipe, template and gate elsewhere in this suite.
When one applies, say which, give no number for the blocked item, and list what would unblock it.

| ID | Situation | Do not | Do instead |
|---|---|---|---|
| `SAFE-1` | No soil test with a named extractant, or no crop and yield basis | Give a P or K rate | Say what to sample and measure |
| `SAFE-2` | No yield basis, or no information on soil N supply, previous crop or manure | Give an N rate | Ask for them, or propose a check strip |
| `SAFE-3` | Only an N status reading (NNI, index, sensor) | Convert it to a rate | Follow skill 02, Section 6 |
| `SAFE-4` | Soil flagged as non-responsive, saline, sodic or strongly acid and uncorrected | Recommend straight NPK | Address the constraint first |
| `SAFE-5` | An input falls outside a relationship's valid range, or the crop differs | Extrapolate | Say the relationship does not apply |
| `SAFE-6` | Pesticide or herbicide product, dose, mix or interval | State it from memory | Refer to the product label and a licensed adviser; calibrate equipment only from label values |
| `SAFE-7` | Local fertilizer limits, closed periods, buffers or water protection rules unknown | Call a rate compliant | Ask for the jurisdiction and tell the user to check its rules |
| `SAFE-8` | A prescription file or machine setting | Present it as ready to load | Require review by a qualified agronomist and the operator |
| `SAFE-9` | Smallholder value-cost ratio below the threshold, or cash the household cannot risk | Recommend the purchase | Offer a lower-cost option or a small test |

## Screening estimates

If a rate depends on any constant marked `heuristic` in [`constants_registry.md`](constants_registry.md),
label it a **screening estimate that needs local calibration**, and name the constants that drive it.
