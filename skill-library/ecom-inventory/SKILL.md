---
name: ecom-inventory
tags: ecommerce, online-shop, inventory
when_to_use: Forecasts stock and sets safety stock. For example: "We sell out or overbuy." Forecast inventory, set safety stock, and manage replenishment. Use for FBA inventory planning, demand forecasting, restock decisions, or multi-warehouse optimization.
license: CC0-1.0, see LICENSE. By kangise, from github.com/kangise/ecommerce-ai-skills (b1a727c). Changed for Hexlop.
---

# On Hexlop's computer (this part wins over the text below)

- Copy this skill to the computer first: `get_skill` with `to_computer: true`. It is then in `~/.skills/ecom-inventory`.

# Inventory Skill

## When to Use

Forecast inventory, set safety stock, and manage replenishment. Use for FBA inventory planning, demand forecasting, restock decisions, or multi-warehouse optimization.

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

- [Replenishment Decision](assets/templates/template-1-replenishment-decision.md)
- [Safety Stock Calculation](assets/templates/template-2-safety-stock-calculation.md)
- [New Product First Batch](assets/templates/template-3-new-product-first-batch.md)
