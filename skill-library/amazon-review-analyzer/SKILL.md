---
name: amazon-review-analyzer
tags: amazon, ecommerce
when_to_use: Finds what buyers love and hate. For example: "I don't know how to improve the product." Deep Amazon review analysis for competitive intelligence and product improvement. Extract sentiment patterns, recurring complaints, feature requests, and competitive insights from customer feedback. Turn reviews into actionable product development and marketing strategies. Use when the user asks about review analysis, customer…
license: MIT, see LICENSE. By Nexscope AI, from github.com/nexscope-ai/amazon-skills (2bcb8cb). Changed for Hexlop.
---

# Amazon Review Analyzer 💬

Transform customer reviews into competitive intelligence and product improvement roadmaps.

## Usage Examples

**Competitor review analysis:**
```
"Analyze reviews for competitor yoga mats - what are customers complaining about?"
```

**Product improvement insights:**
```
"What do customers love/hate about wireless earbuds under $100?"
```

**Market opportunity identification:**
```
"Find unmet needs in the home security camera category from reviews"
```

## Core Capabilities

### 1. Sentiment Pattern Analysis
- Star rating distribution analysis  
- Positive vs negative theme extraction
- Emotional sentiment scoring
- Satisfaction trend identification

### 2. Complaint Mining & Prioritization
- Recurring complaint identification
- Issue severity ranking by frequency
- Quality vs usability problem separation
- Return/refund trigger analysis  

### 3. Feature Request Extraction
- Customer-suggested improvements
- Unmet need identification
- Feature demand prioritization
- Innovation opportunity mapping

### 4. Competitive Review Intelligence
- Cross-competitor sentiment comparison
- Alternative product mentions
- Switching behavior patterns
- Market gap identification

## How It Works

### Step 1: Review Data Collection
*Using web search and Amazon review mining*

Gather comprehensive review data:
- Sample recent reviews across rating levels
- Extract recurring themes and language patterns
- Identify high-impact feedback signals
- Categorize by complaint type and severity

### Step 2: Sentiment & Theme Analysis  
*Multi-dimensional review intelligence*

Analyze customer feedback patterns:
- Sentiment scoring by product features
- Complaint frequency and severity ranking
- Feature request identification and prioritization  
- Competitive mention analysis

### Step 3: Actionable Insights Generation
*Transform feedback into strategy*

Generate specific recommendations:
- Product improvement priorities
- Marketing message opportunities  
- Competitive positioning angles
- Quality issue mitigation strategies

## Output Format

```
## Review Analysis Summary
**Product:** [Product/Category] | **Sample:** [Number] reviews analyzed | **Average Rating:** [X.X★]

### Sentiment Overview
- **Positive themes:** [Top 3 strengths]
- **Negative themes:** [Top 3 complaints]  
- **Overall sentiment:** [Positive/Mixed/Negative]

### Complaint Analysis (by frequency)

| Issue Category | Frequency | Severity | Impact | Example Quote |
|---------------|-----------|----------|--------|---------------|
| [Category]    | [%]       | [High/Med/Low] | [Rating impact] | "[Customer quote]" |

### Feature Request Insights
1. **[Most requested feature]** - mentioned in X% of reviews
2. **[Second feature]** - specific customer language: "[quote]"
3. **[Third opportunity]** - gap vs competitors

### Competitive Intelligence
- **Alternatives mentioned:** [Competitor brands/products]
- **Switching triggers:** [Main reasons customers consider alternatives]
- **Competitive advantages:** [What customers prefer about competitors]

### Action Priorities

**Immediate fixes:**
- [ ] [Critical quality issue to address]
- [ ] [Common usability complaint to resolve]

**Product development:**
- [ ] [Feature to add based on requests]
- [ ] [Design improvement opportunity]

**Marketing opportunities:**
- [ ] [Positive theme to emphasize]
- [ ] [Competitive advantage to highlight]
```

## Best Practices

✅ **Multi-rating analysis**: Examine 1-star, 3-star, and 5-star reviews for different insights

✅ **Recent focus**: Prioritize recent reviews for current product sentiment

✅ **Competitor comparison**: Always analyze 2-3 similar products for context

✅ **Actionable categorization**: Group findings by immediate fixes vs development priorities

✅ **Customer language**: Capture exact phrases customers use for marketing copy

---
