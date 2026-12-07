#!/usr/bin/env python3
"""Check recipe cards against layout v1 (recipe-card-v1.md).

Usage: python3 -I validate_card.py card.json [card2.json ...]
Exit code 1 if any card has errors. Warnings do not fail a card.
Keep the lists below in step with recipe-card-v1.md.
"""
import json
import os
import re
import sys

COURSE = {"main", "side", "dessert", "breakfast", "soup", "snack", "drink", "sauce", "base"}
MAIN = {"beef", "chicken", "pork", "lamb", "seafood", "vegetarian", "other"}
METHOD = {"slow-cook", "one-pot", "bbq", "oven", "stovetop", "fry", "no-bake", "quick", "make-ahead"}
KIND = {"food", "non-food"}
SOURCE_TYPE = {"family", "book", "site", "self"}
SERVE_UNIT = {"serves", "pieces", "batches", "none"}
BASIS = {"stated", "estimated", "none"}
STATUS = {"draft", "reviewed", "confirmed"}
NOTE_TYPE = {"tip", "storage", "variation", "family", "warning", "sketch"}
KNOWN_UNITS = {"g", "kg", "mL", "L", "each", "packet", "cup", "tbsp", "tsp", "pinch",
               "clove", "slice", "can", "bunch", "sprig", "stick", "sheet"}
REQUIRED = ["schemaVersion", "id", "title", "summary", "kind", "course", "mainIngredient",
            "methodTags", "tags", "source", "original", "serves", "time", "equipment",
            "ingredients", "steps", "notes", "nutrition", "derived", "openItems",
            "status", "created", "updated"]
ID_RE = re.compile(r"^[a-z0-9]+(-[a-z0-9]+)*$")
DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")


def check(path):
    errors, warnings = [], []
    try:
        with open(path, encoding="utf-8") as f:
            c = json.load(f)
    except Exception as e:  # not valid JSON
        return [f"not valid JSON: {e}"], []

    for k in REQUIRED:
        if k not in c:
            errors.append(f"missing field: {k}")
    if errors:
        return errors, warnings

    if c["schemaVersion"] != 1:
        errors.append("schemaVersion must be 1")
    if not ID_RE.match(str(c["id"])):
        errors.append("id must be a lowercase slug (a-z, 0-9, hyphens)")
    stem = os.path.splitext(os.path.basename(path))[0]
    if c["id"] != stem:
        errors.append(f"id '{c['id']}' does not match file name '{stem}'")
    for k in ("title", "summary"):
        if not isinstance(c[k], str) or not c[k].strip():
            errors.append(f"{k} must be non-empty text")

    if c["kind"] not in KIND:
        errors.append(f"kind must be one of {sorted(KIND)}")
    elif c["kind"] == "food":
        if c["course"] not in COURSE:
            errors.append(f"course must be one of {sorted(COURSE)}")
        if c["mainIngredient"] not in MAIN:
            errors.append(f"mainIngredient must be one of {sorted(MAIN)}")
    else:
        if c["course"] is not None or c["mainIngredient"] is not None:
            warnings.append("non-food cards should have course and mainIngredient null")

    if not isinstance(c["methodTags"], list) or any(t not in METHOD for t in c["methodTags"]):
        errors.append(f"methodTags must be a list from {sorted(METHOD)}")
    if not isinstance(c["tags"], list):
        errors.append("tags must be a list")

    s = c["source"]
    if not isinstance(s, dict) or s.get("type") not in SOURCE_TYPE:
        errors.append(f"source.type must be one of {sorted(SOURCE_TYPE)}")
    elif not DATE_RE.match(str(s.get("ingested", ""))):
        errors.append("source.ingested must be YYYY-MM-DD")

    o = c["original"]
    if not isinstance(o, dict) or not isinstance(o.get("text"), str) or not o["text"].strip():
        errors.append("original.text must hold the source typed out exactly")
    if isinstance(o, dict) and not isinstance(o.get("images"), list):
        errors.append("original.images must be a list (may be empty)")

    sv = c["serves"]
    if not isinstance(sv, dict) or sv.get("unit") not in SERVE_UNIT or sv.get("basis") not in BASIS:
        errors.append("serves needs value, unit (serves/pieces/batches/none) and basis (stated/estimated/none)")
    elif sv.get("value") is None and sv.get("basis") != "none":
        errors.append("serves.value is blank, so basis must be 'none'")

    if not isinstance(c["ingredients"], list) or not c["ingredients"]:
        errors.append("ingredients must be a non-empty list of groups")
    else:
        for gi, g in enumerate(c["ingredients"]):
            for ii, it in enumerate(g.get("items", [])):
                where = f"ingredients[{gi}].items[{ii}]"
                if not isinstance(it.get("item"), str) or not it["item"].strip():
                    errors.append(f"{where}: item name missing")
                if "asWritten" not in it:
                    errors.append(f"{where}: asWritten missing (use null if the source gave no quantity)")
                q = it.get("qty")
                if q is not None and not isinstance(q, (int, float)):
                    errors.append(f"{where}: qty must be a number or null")
                if q is not None and not it.get("unit"):
                    errors.append(f"{where}: qty given but unit missing")
                if it.get("unit") and it["unit"] not in KNOWN_UNITS:
                    warnings.append(f"{where}: unit '{it['unit']}' is not in the usual list")
                if it.get("unit") == "cup" and "mL" not in it:
                    warnings.append(f"{where}: cup measure without an mL volume")

    if not isinstance(c["steps"], list) or not c["steps"]:
        errors.append("steps must be a non-empty list")
    else:
        for i, st in enumerate(c["steps"]):
            if not isinstance(st.get("text"), str) or not st["text"].strip():
                errors.append(f"steps[{i}]: text missing")

    for i, n in enumerate(c["notes"]):
        if n.get("type") not in NOTE_TYPE:
            errors.append(f"notes[{i}]: type must be one of {sorted(NOTE_TYPE)}")
        if not isinstance(n.get("text"), str) or not n["text"].strip():
            errors.append(f"notes[{i}]: text missing")

    for k in ("derived", "openItems", "equipment"):
        if not isinstance(c[k], list):
            errors.append(f"{k} must be a list")
    if c["status"] not in STATUS:
        errors.append(f"status must be one of {sorted(STATUS)}")
    if c["status"] != "draft" and c["openItems"]:
        warnings.append("status is past draft but openItems is not empty")
    for k in ("created", "updated"):
        if not DATE_RE.match(str(c[k])):
            errors.append(f"{k} must be YYYY-MM-DD")
    return errors, warnings


def main(argv):
    if len(argv) < 2:
        print(__doc__)
        return 2
    bad = 0
    for p in argv[1:]:
        errs, warns = check(p)
        status = "FAIL" if errs else "ok"
        print(f"{os.path.basename(p)}: {status} ({len(errs)} errors, {len(warns)} warnings)")
        for e in errs:
            print("  ERROR  ", e)
        for w in warns:
            print("  warning", w)
        bad += 1 if errs else 0
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
