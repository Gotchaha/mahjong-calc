# Cross-validation notes

`crosscheck.py` validates the TypeScript engine against the PyPI
[`mahjong`](https://pypi.org/project/mahjong/) library over randomly generated
winning hands. Latest result: **18,000 cases (seeds 1-3), 0 mismatches**.

Run it with:

```sh
uv run validation/crosscheck.py -n 6000 --seed 1
```

## Scope choices (not engine differences)

- **Ura dora**: the library has no separate ura-dora parameter, so the
  generator passes no ura indicators. Our ura handling (counted only under
  riichi, reported as a separate yaku entry) is covered by unit tests.
- **Honba / riichi sticks**: always 0 in generated cases; the library folds
  them into `cost` differently. Payment bonuses are covered by unit tests.
- **Rule switches**: `kuitan`, `kiriageMangan`, `kazoeYakuman` and
  `doubleYakuman` are randomized per case and mirrored into the library's
  `OptionalRules`. `multipleYakuman` stays true (the library always stacks).
  `doubleWindPairFu` stays 4, which matches the library's fixed behavior.
- **Tie-breaking**: when several readings of a hand give the same points but
  different han/fu splits, either split is a correct score. Such cases would
  be reported as `TIEBREAK` warnings, not mismatches (none observed so far).

## Fixed by cross-validation

- The engine (and the case generator) allowed chankan combined with houtei;
  the library rejects it, correctly: a robbed kan tile is not a discard.
  `calculate()` now returns `invalid-context` for that combination.
