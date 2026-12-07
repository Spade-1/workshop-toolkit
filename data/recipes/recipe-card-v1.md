# Cooking > Recipe card layout v1 (SETTLED 7 Dec 2026)

This is the layout every recipe follows. One recipe = one card = one JSON file (`data/recipes/<id>.json`). `index.json` is generated from the cards and is never edited by hand. `validate_card.py` checks a card against this layout (`python3 -I validate_card.py <card.json>`).

## Fields on a card
Identity
- `schemaVersion`: 1.
- `id`: lowercase slug, for example `tiramisu-nonna`. Never reused, never renamed. Favourites and links depend on it.
- `title`, `summary` (one line).
- `kind`: `food` or `non-food` (play dough is non-food and is left out of the normal browse).
- `course`: main, side, dessert, breakfast, soup, snack, drink, sauce, base (dough, stock).
- `mainIngredient`: beef, chicken, pork, lamb, seafood, vegetarian (no meat or fish), other.
- `methodTags`: slow-cook, one-pot, bbq, oven, stovetop, fry, no-bake, quick, make-ahead.
- `tags`: free extras.

Source and original
- `source`: type (family, book, site, self), person or name, detail (book and page, URL), medium (handwritten page, printed page, text), date ingested.
- `original.text`: the source typed out exactly as written, spelling mistakes included, `[?]` for anything unreadable. Never edited after ingestion.
- `original.images`: filenames of the scans or photos. The images are kept outside the repository; the card only names them.

Quantities
- `serves`: value, unit (serves, pieces, batches, none) and basis (stated, estimated, none). This is the scale unit.
- `time`: prepMin, cookMin, restMin (chill, ferment), totalMin. Blank if the source doesn't say.
- `equipment`: list.

Ingredients
- A list of groups. Group name is blank for a simple recipe (for example "Poolish", "Dough" otherwise).
- Each item: `item`, `qty`, `unit`, `prep` (chopped, separated), `note`, `asWritten` (the quantity exactly as the source wrote it).

Method
- A list of steps. Each step: `text`, optional `group` (a heading from the source, such as "Day 1" or "Last bit"), optional `label` (bold lead-in), optional `tempC` (conventional and fan-forced).

Notes
- A list. Each note: `type` (tip, storage, variation, family, warning, sketch), `text`, optional `by` (for example Nonna).
- Nothing written in the margins is dropped.

Review
- `nutrition`: optional, per serving, only if the source prints it.
- `derived`: everything worked out (conversions, readings of unclear words).
- `openItems`: questions about the source that are not answered yet.
- `status`: draft, reviewed or confirmed. Every new card starts as draft until Aaron confirms it.
- `created`, `updated` dates.

## Rules
1. The original text is always kept, and the cleaned fields never replace it.
2. Do not add content the source doesn't have. If something is missing, leave it blank and add an open item. Do not guess.
3. Quantities are stored metric when the conversion is exact: AU cup 250 mL, tablespoon 20 mL, teaspoon 5 mL. A dry cup measure stays as `cup` with a volume in `mL`. Grams are stored only if the source gives them. Fractions are stored as decimals to 3 places. `asWritten` always keeps the source quantity.
4. Every ingredient with a quantity scales. "To taste" or "for dusting" has no quantity, so it is a note only.
5. Count items (eggs, carrots) use unit `each`. A guess at size is marked `approx`.
6. Oven temperatures keep both conventional and fan-forced if the source gives both. If it gives one, say which in `derived`.
7. Wording: plain Australian register, short imperative steps, in the order the source uses. The meaning stays the same as the source.
8. A multi-part recipe uses ingredient groups and step groups with the same names.
9. Everything read or converted goes in `derived`. Everything unclear goes in `openItems`.
10. Search covers title, tags and ingredient names.

## Index (generated)
One row per card: id, title, kind, course, mainIngredient, methodTags, totalMin, serves, source type and person, status, tags.

## Portability
- Plain text. No app is needed to read a card.
- Field names stay close to the schema.org Recipe format (name, recipeIngredient, recipeInstructions, recipeYield, prepTime, cookTime) so an export for other recipe software is a small script. Not verified against any particular app yet.

## Not wired into the app yet
These files are data only. No screen reads them and `sw.js` does not cache them, so the app behaves the same as before.
