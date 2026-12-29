---
name: firecrawl-market-research
tags: research, science, firecrawl, market
when_to_use: Studies markets and companies. For example: "How big is this market?." Research markets and companies with Firecrawl using current, cited figures: market size, growth, trends, financials and earnings. Use when the user asks for market research, an industry overview or a comparison of companies by the numbers, since these figures change faster than training data.
license: ISC, see LICENSE. By Firecrawl, from github.com/firecrawl/firecrawl-workflows (d2a9862). Changed for Hexlop.
---

# Firecrawl Market Research

Use this for sourced market and financial research.

## Onboarding Interview

Infer the market/company, data focus, timeframe, and output format from context. If the research target is clear, proceed immediately.

Ask at most 1-3 concise questions only if blocked, such as the market/company, required data focus, or timeframe/geography.

## Firecrawl Collection Plan

Use Firecrawl search and scrape for market reports, news, investor relations, SEC filings, and company pages. Use browser where charts, tabs, period selectors, or financial portals require interaction.

Common sources include company investor relations pages, SEC filings, financial portals, earnings releases, industry reports, and news.

## Parallel Work

If appropriate, use sub-agents or equivalent parallel task runners:

- company financials
- market metrics
- industry trends
- recent news and analyst commentary
- source validation

## Final Deliverable

```markdown
# Market Research: [Market]

## Market Overview
[Industry description, size, growth, key players]

## Company Profiles
[Financial summary, market metrics, recent developments]

## Comparison Tables
[Revenue, margins, valuation multiples, growth]

## Trends And Outlook
[Industry trends, forecasts, risks]

## Sources
[URLs and data extracted]

## Rerun Inputs
workflow: firecrawl-market-research
query: [market/company]
companies: [list]
data_points: [all/financial/metrics/trends]
output: [json/markdown]
```

## Quality Bar

- Cross-reference key numbers when possible.
- Note conflicting data across sources.
- Include period and unit for every metric.
- Do not provide financial advice.
