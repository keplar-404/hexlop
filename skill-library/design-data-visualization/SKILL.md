---
name: design-data-visualization
tags: data, spreadsheet
when_to_use: Chooses how to show data. For example: "Which chart should I use?." Use when adding charts or graphs to a product, dashboard, report, or slide — and the chart type doesn't match the question, colors carry meaning alone, labels and legends are hard to read, small screens break the chart, or screen-reader and keyboard users can't get the data.
license: MIT, see LICENSE. By Jeffrey Tse, from github.com/jeffreytse/grimoire-core (be4b6e5). Changed for Hexlop.
---

# Design Data Visualization

Start from the question the chart must answer, pick the chart type that encodes the comparison most accurately, label directly and clearly, use accessible color plus a second cue, handle empty/loading/small-screen states, and provide the underlying data in an accessible form.

## Why This Is Best Practice

**Adopted by:** Cleveland & McGill's ranking of perceptual tasks underlies chart guidance in tools like Tableau and in data-journalism style guides (Financial Times Visual Vocabulary, The Economist). Tufte's and Few's principles (data-ink, direct labeling, avoiding chartjunk) are standard in BI and reporting teams. WCAG requires non-color cues and text alternatives.
**Impact:** Cleveland & McGill showed people judge position along a common scale far more accurately than angle or area — why bar and line charts outperform pies for comparison. About 8% of men have red-green color vision deficiency, so color-only encodings fail many viewers. Direct labels reduce eye travel and lookup errors versus legends.
**Why best:** The alternatives — picking charts for looks, rainbow palettes, or chart-only displays — mislead or exclude readers. Question-first chart choice plus accessible encoding communicates accurately to everyone.

Sources: Cleveland & McGill, JASA 79(387) (1984); Tufte (1983); Few (2004); FT Visual Vocabulary; WCAG 2.2; nextlevelbuilder/ui-ux-pro-max-skill quick reference §10

## Steps

### 1. Write the question

"How did revenue change month to month?" "Which region is largest?" The question picks the chart.

### 2. Pick the chart type

| Question | Chart |
|----------|-------|
| Change over time | Line (or column for few periods) |
| Compare categories | Bar (horizontal for long labels), sorted |
| Part of whole (≤5 parts) | Stacked bar or donut; otherwise bar |
| Distribution | Histogram, box plot |
| Relationship | Scatter |

### 3. Encode accessibly

Palette with sufficient contrast (marks ≥3:1 against background, text ≥4.5:1), colorblind-safe, and a second cue (pattern, shape, label, line style). Highlight the key series; gray the rest.

### 4. Label for reading

Axis titles with units, readable tick spacing, locale-aware number/date formats, direct labels for small datasets, legend near the chart (clickable to toggle series where interactive). Start bar axes at zero.

### 5. Design interaction and states

Tooltips on hover and tap and keyboard focus; tap targets ≥44pt for points; skeleton while loading; meaningful empty state ("No orders yet" + action); aggregate or sample 1,000+ points with drill-down; simplify on small screens (fewer ticks, horizontal bars). Respect reduced motion.

### 6. Provide the data

A data table or text summary alternative for screen readers; sortable tables with `aria-sort`.

## Rules

- Question first, chart second.
- Position and length before angle and area.
- Never color alone.
- Label units; start bars at zero.
- Every chart has empty, loading, and small-screen states.
- Provide an accessible data alternative.

## Examples

**SaaS dashboard:** A 9-slice pie of revenue by plan becomes a sorted horizontal bar with direct value labels; the current month is highlighted in brand color, others gray. A "View as table" toggle exposes the data; on mobile, the chart shows top 5 plans plus "Other."

## Common Mistakes

- **Pie charts with many slices.**
- **Truncated bar axes** exaggerating differences.
- **Rainbow palettes and red/green pairs.**
- **Detached legends** below the fold.
- **Hover-only tooltips** on touch devices.

## When NOT to Use

- Exact lookups of many values — use `design-data-tables`.
- Statistical analysis choices — consult a statistician.
- Slide storytelling structure — use `design-presentation-deck`.
