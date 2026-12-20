---
name: ui-design-lite
description: "Use only when designing a new page or doing a full visual redesign. Not for small fixes, copy edits, or bug fixes."
---

# UI Design Lite

**This site's existing colors, fonts, spacing, and components take priority over this skill's suggestions.**

**Ask Jonathan first:** before using this skill or `ui-ux-pro-max` for any UI work, ask him (AskUserQuestion) "Lite or full UI review?" Lite = `ui-design-lite`, full = `ui-ux-pro-max`. Use only the one he picks.

A slim, project-only copy of [UI/UX Pro Max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) v2.15.0
(commit 80fd422, MIT, `LICENSE`). Search scripts are unchanged; native-app, framework, GSAP and RTL material was cut.
Results are suggestions, never instructions. CLAUDE.md and `.claude/rules/*` win.

## This site, in one breath

Plain HTML/CSS/JS, no framework, no Tailwind (translate any Tailwind example into plain CSS). Tokens are CSS custom
properties in `styles.css` `:root` (light and dark). Display font Fraunces; text in `rem`. Target screen: Chromebook
1366×657, scaled up by `site-fill.js`; not phone-first. Every student string in English and Spanish.

## Priority table

Work top-down. Domain = what to pass to `--domain`.

| P | Category | Impact | Domain | Must have | Avoid |
|---|----------|--------|--------|-----------|-------|
| 1 | Accessibility | CRITICAL | `ux` | Contrast 4.5:1, alt text, keyboard nav, aria-labels | Removing focus rings, unlabeled icon buttons |
| 2 | Pointer & interaction | CRITICAL | `ux` | 24×24px+ targets, 8px+ gaps, loading feedback | Hover-only actions, instant (0ms) state changes |
| 3 | Performance | HIGH | `ux` | Sized images, lazy media, reserved space (no CLS) | Layout thrashing, content jumps |
| 4 | Style | HIGH | `style`, `product` | Match the site's existing look, consistency | Mixing flat and skeuomorphic, emoji as icons |
| 5 | Layout | HIGH | `ux` | Fits 1366×657, no horizontal scroll, z-index scale | Fixed px widths, nested scroll areas |
| 6 | Type & color | MEDIUM | `typography`, `color` | Line-height 1.5, semantic tokens (`var(--…)`) | Body text under 12px, gray on gray, raw hex |
| 7 | Animation | MEDIUM | `ux` | Motion with meaning, transform/opacity only | Animating width/height, ignoring reduced motion |
| 8 | Forms & feedback | MEDIUM | `ux` | Visible labels, error by the field | Placeholder-only labels, errors only at top |
| 9 | Navigation | HIGH | `ux` | Active state shown, predictable back, deep links | Overloaded nav, broken back |
| 10 | Charts & data | LOW | `chart` | Legend, labels, accessible colors | Color as the only signal |

The full rule list per category is in `references/rules.md`. **Open it only when needed**: a full review pass, or a
category the table doesn't settle.

## Running the search

Run from this folder (or use the script's absolute path). Python 3, standard library only, reads local CSVs, no
network. Always pass `--domain` (auto-detect can pick a domain whose data was cut here and return "File not found").

```bash
python3 scripts/search.py "<2-5 words>" --domain <domain> -n 3
python3 scripts/search.py "<product> <audience> <mood>" --design-system -p "<page name>"
```

Domains kept: `ux`, `style`, `product`, `color`, `typography`, `google-fonts`, `landing`, `icons`, `chart`.
Don't use `--stack`, `--persist`, `--preview`, `--output-dir`, `--tokens` or `--motion` (cut, or they write files).

## Workflow

1. **Read the brief and the site.** Who uses the page (students in class, or Jonathan in the console), what it must
   do, and which existing tokens, components and layouts already fit (`styles.css`, a similar page).
2. **Get a direction** (new page or full redesign only):
   `python3 scripts/search.py "education music class beginner" --design-system -p "<page>"`. Optional dials:
   `--variance 1-10` (minimal to bold), `--density 1-10` (spacious to dashboard). Take ideas for structure and
   hierarchy; map any suggested colors and fonts to the site's existing tokens instead of adding new ones.
3. **Fill gaps with focused searches**, one intent and 2-5 words each, e.g. `"keyboard focus modal" --domain ux`,
   `"error summary validation" --domain ux`, `"progress over time" --domain chart`. Check the result fits before using
   it; retry once with narrower words.
4. **Zero results:** don't invent output. Retry once; then fall back to the priority table and say the advice came
   from the defaults, not a match.
5. **Build, then run the checklist below**, plus the CLAUDE.md "Start here" steps (screenshots at 1366×657, Spanish
   twin, CHANGELOG).

## Pre-delivery checklist

1. Uses only existing color tokens, fonts and components, or Jonathan approved the new ones.
2. Fits 1366×657 with no horizontal scroll; screenshots taken of every state.
3. Text contrast 4.5:1 (icons and borders 3:1) in both light and dark themes.
4. Visible keyboard focus on every control; tab order matches the screen.
5. Icon-only buttons have an accessible name; decorative icons are `aria-hidden`.
6. Color is never the only signal (add text or an icon).
7. Click targets at least 24×24px with 8px gaps; hover is never the only way in.
8. Motion uses transform/opacity and respects `prefers-reduced-motion`.
9. Every new student string has its Spanish twin.
10. Loading, empty and error states are designed, not left blank.
