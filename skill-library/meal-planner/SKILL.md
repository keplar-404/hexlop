---
name: meal-planner
tags: fitness, nutrition, wellbeing
when_to_use: Plans a week of meals. For example: "What do we eat tonight?." Plan a week of meals around the user's preferences and time, then produce a single organized grocery list. Use when the user says "plan my meals", "what should I cook this week", "make me a meal plan", or "sort out dinner for the week".
license: MIT, see LICENSE. By Damian Malliaros, from github.com/Itsme23476/everyday-claude-skills (9deb259). Changed for Hexlop.
---

# Meal Planner

Plan real meals a real person will actually cook, then hand over one clean
shopping list.

## Ask first (only what you don't already know)

- How many people, how many days?
- Any diet, allergies, or hard dislikes?
- How much time on a weeknight — 15 minutes or happy to cook properly?
- Anything already in the fridge to use up?

Keep it to a couple of quick questions. Don't interrogate.

## Plan

- One meal per day unless they asked for more. Vary the protein and cuisine so
  it doesn't feel repetitive.
- Reuse ingredients across meals so nothing's bought for a single dish and left
  to rot — call this out ("half the coriander here, the rest in Thursday's").
- Keep weeknights fast; put anything involved on the weekend.
- Note roughly how long each takes.

## Deliver

```
MON  Chicken traybake — 35m
TUE  Black bean tacos — 20m
WED  Leftover chicken fried rice — 15m
...

GROCERY LIST
Produce: onions ×3, coriander, limes ×4, ...
Protein: chicken thighs 1kg, ...
Pantry: black beans ×2 tins, ...
(skip — already have: rice, olive oil, garlic)
```

Group the list by aisle/section so shopping is one pass, not five laps.

## Rules

- Don't plan meals around ingredients that are hard to find or wildly out of
  season unless the user asks.
- If they gave a budget, stay in it and show a rough total.
- Never order groceries or spend money — the list is the output.
