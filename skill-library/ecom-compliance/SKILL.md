---
name: ecom-compliance
tags: ecommerce, online-shop, compliance
when_to_use: Checks product rules and trade codes. For example: "My product may be blocked." Check product compliance, HS codes, IP risks, and platform requirements. Use for category approval, FDA/FCC/CE documentation, IP infringement screening, or dangerous goods classification.
license: CC0-1.0, see LICENSE. By kangise, from github.com/kangise/ecommerce-ai-skills (b1a727c). Changed for Hexlop.
---

# On Hexlop's computer (this part wins over the text below)

- Copy this skill to the computer first: `get_skill` with `to_computer: true`. It is then in `~/.skills/ecom-compliance`.

# Compliance Skill

## When to Use

Check product compliance, HS codes, IP risks, and platform requirements. Use for category approval, FDA/FCC/CE documentation, IP infringement screening, or dangerous goods classification.

## Method

### Step 1: Read Platform Constraints

Read `references/constraints.md` for platform-specific rules (character limits, byte constraints, format requirements).

### Step 2: Review Boundaries

Read `references/boundaries.md` to know when this skill should NOT be used.

### Step 3: Pick the Prompt

Pick the appropriate prompt from `references/playbook.md` for your scenario.

### Step 4: Execute and Verify

Execute the prompt with your data. Use the `<自检>/<self_check>/<セルフチェック>` self-check block in each prompt to verify output quality before delivering results.

## References

- [Constraints](references/constraints.md) — Platform rules and limits
- [Playbook](references/playbook.md) — Prompt collection
- [Boundaries](references/boundaries.md) — When not to use

## Templates

Copy-ready prompt templates (in `assets/templates/`):

- [Certification Requirement Checklist](assets/templates/template-1-certification-checklist.md)
- [Multi-Market Compliance Analysis](assets/templates/template-2-multi-market-compliance-analysis.md)
