# PDF-to-Markdown Conversion Guidelines

**Purpose**: These Markdown files are **development reference documents**. The development team will directly use them to implement features, write code, and build systems. Every inaccuracy — a wrong number, a misspelled field name, a missing table row — will propagate into development errors. Treat accuracy as your highest priority.

## Markdown Writing Standards

### Structure Requirements
- Organize content so developers can quickly locate specifications, API definitions, data schemas, business rules, and workflow descriptions
- Each Markdown file must begin with the corresponding PDF page range: `> Corresponding PDF pages: P{start}-P{end}`
- Use standard Markdown syntax (headings, tables, lists, code blocks)
- Preserve the original document's heading hierarchy (main heading → subheading → content)

### Content Accuracy
- **Numbers**: Amounts, percentages, and ratios must exactly match the PDF
- **Terminology**: Preserve original terminology without translation or substitution (even if it appears to be a typo). Do NOT correct spelling, grammar, or wording — transcribe exactly as written in the extracted text files.
- **Text source**: Always use `extracts/texts/` as the authoritative source for text content. Page screenshots (`extracts/images/`) are for verifying layout, structure, and image placement only — do NOT read or OCR text from screenshots.
- **Tables**: Column count, row count, and data must match the PDF
- **Charts/Figures**: If a corresponding embedded image exists in `extracts/embedded/`, embed it directly using `![Description](./extracts/embedded/page_XX_img_YY.png)` — no additional text description needed. If no embedded image is available, describe the chart/figure content in text (data points, trends, key takeaways) or use a language-appropriate marker (e.g., `[Chart: description]`).
- **Embedded images**: Read `extracts/embedded/metadata.json` for the complete image inventory. Each entry contains `page`, `file`, `x`, `y`, `width`, `height`, `page_width`, `page_height`, and `classification`. Rules:
  - **Skip** images with `"classification": "decorative"` — these are already filtered by size heuristics (full-page backgrounds, tiny elements).
  - **Visually inspect every remaining image**: For each image with `"classification": "content"`, you MUST use the Read tool to view the actual image file before deciding to embed it. The `"content"` classification is only a size-based hint, not a final decision.
  - **Do NOT embed** any of the following, even if classified as `"content"`:
    - PDF template assets (backgrounds, borders, decorative shapes, gradient fills)
    - Logos or branding elements that appear repeatedly across pages
    - Header/footer decorative elements
    - Solid color blocks or simple geometric shapes used for layout
    - Any image that is clearly not part of the document's informational content
  - **Reference/inspiration images**: If an image appears to be a screenshot of another website, app, or product used as a visual reference or style example (e.g., inserted without caption or explanation), still embed it but annotate it in the Markdown with a language-appropriate marker (e.g., `> [Reference Image]` for English users) so developers know it is a design reference, not the document's own content.
  - **DO embed**: Charts, diagrams, photos, screenshots, illustrations, infographics, and any image that conveys meaningful information to the reader.
  - **Placement**: Use `y / page_height` to determine approximate vertical position on the page (0 = top, 1 = bottom). Place the image reference at the corresponding position within that page's Markdown content.
  - **Completeness**: Cross-check all images you decided to embed against the page screenshots to ensure no meaningful content images are missed.
- **Handwritten/Whiteboard content**: Transcribe as best as possible; for unreadable portions, use a language-appropriate marker (e.g., `[Unclear in Original]` for English users)

### Chapter Detection Rules
- Identify major heading patterns in the PDF (standalone page titles, lines with noticeably larger fonts)
- Each chapter produces a separate Markdown file
- File naming format: `{number}-{chapter-name}.md` (e.g., `01-Platform-Introduction.md`)
- The table of contents file is always named `00-Table-of-Contents.md` (fixed, does not change with user's language)

> **Note:** File names adapt to the user's language, except `00-Table-of-Contents.md` which is always fixed.

### Table of Contents Format

```markdown
# {Document Title}

> **Document Description**

## Document Structure

| No. | File | Pages | Description |
|-----|------|-------|-------------|
| 01 | Chapter Name | P1-P5 | Brief description |
| 02 | Chapter Name | P6-P10 | Brief description |
```

> **Note:** The table of contents format adapts to the user's language.

## Verification Standards

**Context**: These documents will be used directly for software development. Verification must be performed from a developer's perspective — would a developer reading this Markdown produce the correct implementation? A wrong API parameter name, a missing enum value, or an inaccurate data type will cause bugs.

### Severity Levels

| Level | Definition | Examples |
|-------|-----------|----------|
| **High** | Data errors, conceptual errors, missing content | Wrong amounts, wrong percentages, entire paragraphs missing |
| **Medium** | Inconsistent terminology, inaccurate descriptions, structural errors | Incorrect proper nouns, misattributed fields |
| **Low** | Punctuation, formatting, minor wording differences | Exclamation mark count, spacing differences |

### Verification Report Format

```markdown
## Verification Report: {file name}

### Issues
| # | Location | Type | Markdown Content | Correct PDF Content | Severity |
|---|----------|------|-----------|-------------------|----------|
| 1 | Section "API Parameters" | Data error | "timeout: 60" | "timeout: 30" | High |
| 2 | Table row 3 | Missing content | (row missing) | "status: pending" | High |

### Summary
- Total issues: {count}
- High: {count} / Medium: {count} / Low: {count}
```

## Agent Distribution Strategy

- **Max 15 pages per agent** across all stages to avoid context overflow
- Documents exceeding 40 pages must be split into at least 3 groups
- Verify stage: each agent must cross-reference three sources simultaneously — Markdown + page screenshots + extracted text
- Fix-Verify loop: group by file, 1–3 Markdown files per agent
