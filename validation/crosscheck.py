# /// script
# requires-python = ">=3.10"
# dependencies = ["mahjong>=1.2,<2"]
# ///
"""Cross-validate the TypeScript engine against the PyPI `mahjong` library.

Generates random winning hands plus contexts, scores them with both engines
(the TS engine through validation/engine-cli.ts) and diffs han/fu/points.

Usage: uv run validation/crosscheck.py [-n 5000] [--seed 1]
"""

from __future__ import annotations

import argparse
import json
import random
import subprocess
import sys
from collections import Counter
from dataclasses import dataclass, field

from mahjong.constants import EAST
from mahjong.hand_calculating.hand import HandCalculator
from mahjong.hand_calculating.hand_config import HandConfig, OptionalRules
from mahjong.meld import Meld

MAN, PIN, SOU = 0, 9, 18
FIVES = (4, 13, 22)
HONORS = list(range(27, 34))
TERMINALS = [0, 8, 9, 17, 18, 26]
KOKUSHI_KINDS = TERMINALS + HONORS

Tile = tuple[int, bool]  # (kind 0..33, red)


def notation(tiles: list[Tile]) -> str:
    out = []
    for kind, red in tiles:
        if kind >= 27:
            out.append(f"{kind - 26}z")
        else:
            suit = "mps"[kind // 9]
            out.append(f"0{suit}" if red else f"{kind % 9 + 1}{suit}")
    return "".join(out)


@dataclass
class Case:
    concealed: list[Tile] = field(default_factory=list)  # excluding winning tile
    melds: list[tuple[str, list[Tile]]] = field(default_factory=list)
    winning: Tile = (0, False)
    indicators: list[Tile] = field(default_factory=list)
    ctx: dict = field(default_factory=dict)
    rules: dict = field(default_factory=dict)

    def to_request(self) -> dict:
        return {
            "concealed": notation(self.concealed),
            "melds": [{"type": t, "tiles": notation(tiles)} for t, tiles in self.melds],
            "winning": notation([self.winning]),
            "ctx": {**self.ctx, "dora": notation(self.indicators), "ura": ""},
            "rules": self.rules,
        }


# ---------------------------------------------------------------- generation


def gen_kinds(rng: random.Random, style: str) -> tuple[list[tuple[str, int]], int] | None:
    """Random 4 sets + pair as (type, base_kind) list. None if impossible."""
    if style == "one_suit":
        suit = rng.choice((MAN, PIN, SOU))
        run_bases = [suit + n for n in range(7)]
        triplet_kinds = [suit + n for n in range(9)] + (HONORS if rng.random() < 0.4 else [])
        pair_kinds = triplet_kinds
    elif style == "honor":
        run_bases = [rng.choice((MAN, PIN, SOU)) + n for n in range(7)]
        triplet_kinds = HONORS * 3 + TERMINALS
        pair_kinds = HONORS + TERMINALS
    elif style == "terminal":
        run_bases = [MAN, MAN + 6, PIN, PIN + 6, SOU, SOU + 6]
        triplet_kinds = TERMINALS + HONORS
        pair_kinds = TERMINALS + HONORS
    else:
        run_bases = [s + n for s in (MAN, PIN, SOU) for n in range(7)]
        triplet_kinds = list(range(34))
        pair_kinds = list(range(34))

    triplet_prob = {"normal": 0.35, "one_suit": 0.4, "honor": 0.8, "terminal": 0.75}[style]
    sets: list[tuple[str, int]] = []
    for _ in range(4):
        if rng.random() < triplet_prob or not run_bases:
            sets.append(("triplet", rng.choice(triplet_kinds)))
        else:
            sets.append(("run", rng.choice(run_bases)))
    return sets, rng.choice(pair_kinds)


def try_gen(rng: random.Random) -> Case | None:
    case = Case()
    style = rng.choices(
        ["normal", "one_suit", "honor", "terminal", "chiitoi", "kokushi", "chuuren"],
        weights=[38, 20, 12, 8, 12, 6, 4],
    )[0]

    counts: Counter[int] = Counter()

    if style == "chiitoi":
        kinds = rng.sample(range(34), 7)
        tiles = [(k, False) for k in kinds for _ in range(2)]
        win = rng.choice(tiles)
        tiles.remove(win)
        case.concealed, case.winning = tiles, win
        counts.update(k for k, _ in tiles + [win])
    elif style == "kokushi":
        dup = rng.choice(KOKUSHI_KINDS)
        tiles = [(k, False) for k in KOKUSHI_KINDS] + [(dup, False)]
        win = rng.choice(tiles)
        tiles.remove(win)
        case.concealed, case.winning = tiles, win
        counts.update(k for k, _ in tiles + [win])
    elif style == "chuuren":
        suit = rng.choice((MAN, PIN, SOU))
        nums = [0, 0, 0, 1, 2, 3, 4, 5, 6, 7, 8, 8, 8] + [rng.randrange(9)]
        tiles = [(suit + n, False) for n in nums]
        win = rng.choice(tiles)
        tiles.remove(win)
        case.concealed, case.winning = tiles, win
        counts.update(k for k, _ in tiles + [win])
    else:
        gen = gen_kinds(rng, style)
        if gen is None:
            return None
        sets, pair = gen
        set_tiles: list[tuple[str, list[Tile]]] = []
        for set_type, base in sets:
            if set_type == "run":
                set_tiles.append(("run", [(base + i, False) for i in range(3)]))
            else:
                set_tiles.append(("triplet", [(base, False)] * 3))
        concealed_sets: list[list[Tile]] = []
        for set_type, tiles in set_tiles:
            r = rng.random()
            if set_type == "run" and r < 0.2:
                case.melds.append(("chi", tiles))
            elif set_type == "triplet" and r < 0.2:
                case.melds.append(("pon", tiles))
            elif set_type == "triplet" and r < 0.3:
                kan_type = "ankan" if rng.random() < 0.5 else "minkan"
                case.melds.append((kan_type, tiles + [tiles[0]]))
            else:
                concealed_sets.append(tiles)
        pool = [t for tiles in concealed_sets for t in tiles] + [(pair, False)] * 2
        if not pool:
            return None
        win = rng.choice(pool)
        pool.remove(win)
        case.concealed, case.winning = pool, win
        counts.update(k for k, _ in pool + [win])
        counts.update(k for _, tiles in case.melds for k, _ in tiles)

    if any(c > 4 for c in counts.values()):
        return None

    # Red fives: at most one per suit; forced when all four copies are used.
    for five in FIVES:
        if counts[five] == 0:
            continue
        if counts[five] < 4 and rng.random() > 0.35:
            continue
        spots = [i for i, (k, _) in enumerate(case.concealed) if k == five]
        meld_spots = [
            (mi, ti)
            for mi, (_, tiles) in enumerate(case.melds)
            for ti, (k, _) in enumerate(tiles)
            if k == five
        ]
        choices: list = spots + meld_spots + (["win"] if case.winning[0] == five else [])
        pick = rng.choice(choices)
        if pick == "win":
            case.winning = (five, True)
        elif isinstance(pick, tuple):
            case.melds[pick[0]][1][pick[1]] = (five, True)
        else:
            case.concealed[pick] = (five, True)

    # Dora indicators from the remaining live tiles.
    available = [k for k in range(34) if counts[k] < 4]
    for _ in range(rng.randint(1, 2)):
        if not available:
            break
        k = rng.choice(available)
        case.indicators.append((k, False))
        counts[k] += 1
        available = [k for k in range(34) if counts[k] < 4]

    # Context.
    menzen = all(t == "ankan" for t, _ in case.melds)
    has_kan = any(t in ("ankan", "minkan") for t, _ in case.melds)
    tsumo = rng.random() < 0.5
    riichi = "none"
    if menzen and rng.random() < 0.45:
        riichi = "double" if rng.random() < 0.12 else "riichi"
    ippatsu = riichi != "none" and rng.random() < 0.3
    rinshan = tsumo and has_kan and not ippatsu and rng.random() < 0.3
    chankan = not tsumo and rng.random() < 0.04
    last_tile = not rinshan and not chankan and rng.random() < 0.06
    seat = rng.randrange(4)
    tenhou = chihou = False
    if (
        tsumo
        and not case.melds
        and riichi == "none"
        and not last_tile
        and rng.random() < 0.03
    ):
        tenhou, chihou = seat == 0, seat != 0

    case.ctx = {
        "winType": "tsumo" if tsumo else "ron",
        "roundWind": rng.randrange(3),
        "seatWind": seat,
        "riichi": riichi,
        "ippatsu": ippatsu,
        "honba": 0,
        "sticks": 0,
        "rinshan": rinshan,
        "chankan": chankan,
        "lastTile": last_tile,
        "tenhou": tenhou,
        "chihou": chihou,
    }
    case.rules = {
        "kuitan": rng.random() < 0.85,
        "kiriageMangan": rng.random() < 0.5,
        "kazoeYakuman": rng.random() < 0.8,
        "multipleYakuman": True,
        "doubleYakuman": rng.random() < 0.85,
        "doubleWindPairFu": 4,
    }
    return case


def gen_case(rng: random.Random) -> Case:
    while True:
        case = try_gen(rng)
        if case is not None:
            return case


# ------------------------------------------------------------- python engine


CALCULATOR = HandCalculator()


def alloc_136(case: Case) -> tuple[list[int], int, list[Meld], list[int]]:
    used: Counter[int] = Counter()

    def alloc(tile: Tile) -> int:
        kind, red = tile
        if red:
            return kind * 4  # aka dora ids: 16 / 52 / 88
        idx = (1 if kind in FIVES else 0) + used[kind]
        used[kind] += 1
        if idx == 4:
            # All three plain copies of this five are taken, so this tile is
            # physically the red one. Only indicators ever get here (a hand
            # holding all four fives is forced to mark one red), and aka is
            # not counted for indicator tiles, so the red id is harmless.
            assert kind in FIVES
            idx = 0
        assert idx < 4
        return kind * 4 + idx

    tiles: list[int] = [alloc(t) for t in case.concealed]
    win_id = alloc(case.winning)
    tiles.append(win_id)
    melds: list[Meld] = []
    for meld_type, meld_tiles in case.melds:
        ids = [alloc(t) for t in meld_tiles]
        tiles.extend(ids)
        if meld_type == "chi":
            melds.append(Meld(meld_type=Meld.CHI, tiles=sorted(ids)))
        elif meld_type == "pon":
            melds.append(Meld(meld_type=Meld.PON, tiles=ids))
        else:
            melds.append(Meld(meld_type=Meld.KAN, tiles=ids, opened=meld_type == "minkan"))
    indicators = [alloc(t) for t in case.indicators]
    return tiles, win_id, melds, indicators


def run_python(case: Case) -> dict:
    tiles, win_id, melds, indicators = alloc_136(case)
    ctx, rules = case.ctx, case.rules
    config = HandConfig(
        is_tsumo=ctx["winType"] == "tsumo",
        is_riichi=ctx["riichi"] != "none",
        is_daburu_riichi=ctx["riichi"] == "double",
        is_ippatsu=ctx["ippatsu"],
        is_rinshan=ctx["rinshan"],
        is_chankan=ctx["chankan"],
        is_haitei=ctx["winType"] == "tsumo" and ctx["lastTile"],
        is_houtei=ctx["winType"] == "ron" and ctx["lastTile"],
        is_tenhou=ctx["tenhou"],
        is_chiihou=ctx["chihou"],
        player_wind=EAST + ctx["seatWind"],
        round_wind=EAST + ctx["roundWind"],
        options=OptionalRules(
            has_open_tanyao=rules["kuitan"],
            has_aka_dora=True,
            has_double_yakuman=rules["doubleYakuman"],
            kazoe_limit=(
                HandConfig.KAZOE_LIMITED if rules["kazoeYakuman"] else HandConfig.KAZOE_SANBAIMAN
            ),
            kiriage=rules["kiriageMangan"],
            fu_for_open_pinfu=True,
            fu_for_pinfu_tsumo=False,
        ),
    )
    try:
        result = CALCULATOR.estimate_hand_value(
            tiles, win_id, melds=melds or None, dora_indicators=indicators or None, config=config
        )
    except Exception as e:  # noqa: BLE001 - report any library crash as a diff
        return {"ok": False, "error": f"exception: {e}"}
    if result.error:
        return {"ok": False, "error": str(result.error)}
    return {
        "ok": True,
        "han": result.han,
        "fu": result.fu,
        "total": result.cost["main"] + 2 * result.cost["additional"],
        "yaku": [str(y) for y in result.yaku or []],
        "fu_details": result.fu_details,
    }


# --------------------------------------------------------------- comparison


ERROR_MAP = {"no-yaku": "no_yaku", "not-winning": "hand_not_winning"}


def compare(ts: dict, py: dict) -> tuple[str, str]:
    """Returns (category, note). Category 'match' means agreement."""
    if ts["ok"] and py["ok"]:
        if ts["total"] != py["total"]:
            return "POINTS", f"ts {ts.get('han')}han/{ts.get('fu')}fu/{ts['total']} vs py {py['han']}han/{py['fu']}fu/{py['total']} {py['yaku']}"
        if ts["yakumanUnits"] == 0 and py["han"] < 13 and (ts["han"], ts["fu"]) != (py["han"], py["fu"]):
            return "TIEBREAK", f"same points {ts['total']}: ts {ts['han']}/{ts['fu']} vs py {py['han']}/{py['fu']}"
        return "match", ""
    if not ts["ok"] and not py["ok"]:
        if ERROR_MAP.get(ts["error"], ts["error"]) != py["error"]:
            return "ERRKIND", f"ts error {ts['error']} vs py error {py['error']}"
        return "match", ""
    if ts["ok"]:
        return "STATUS", f"ts ok ({ts.get('han')}han {ts.get('fu')}fu {ts['total']} {ts.get('yaku')}) vs py error {py['error']}"
    return "STATUS", f"ts error {ts['error']} ({ts.get('detail', '')}) vs py ok ({py['han']}han {py['fu']}fu {py['total']} {py['yaku']})"


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("-n", type=int, default=5000)
    parser.add_argument("--seed", type=int, default=1)
    parser.add_argument("--max-samples", type=int, default=10)
    args = parser.parse_args()

    rng = random.Random(args.seed)
    cases = [gen_case(rng) for _ in range(args.n)]
    requests = "\n".join(json.dumps(c.to_request()) for c in cases)

    proc = subprocess.run(
        ["npx", "tsx", "validation/engine-cli.ts"],
        input=requests,
        capture_output=True,
        text=True,
        check=True,
    )
    ts_results = [json.loads(line) for line in proc.stdout.strip().split("\n")]
    assert len(ts_results) == len(cases), f"{len(ts_results)} results for {len(cases)} cases"

    categories: Counter[str] = Counter()
    samples: dict[str, list[str]] = {}
    for case, ts in zip(cases, ts_results):
        py = run_python(case)
        category, note = compare(ts, py)
        categories[category] += 1
        if category != "match" and len(samples.setdefault(category, [])) < args.max_samples:
            samples[category].append(f"{note}\n    case: {json.dumps(case.to_request())}")

    print(f"\n=== crosscheck: {args.n} cases (seed {args.seed}) ===")
    for category, count in categories.most_common():
        print(f"{category:10} {count}")
    for category, notes in samples.items():
        print(f"\n--- {category} samples ---")
        for note in notes:
            print(f"  {note}")

    real_mismatches = sum(
        count for category, count in categories.items() if category not in ("match", "TIEBREAK")
    )
    print(f"\nreal mismatches: {real_mismatches} (tie-break-only diffs: {categories['TIEBREAK']})")
    return 1 if real_mismatches else 0


if __name__ == "__main__":
    sys.exit(main())
