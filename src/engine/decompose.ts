import type { Meld, TileKind, WinType } from './types';
import { isHonor, isTerminalOrHonor, numberOf } from './tiles';

export type WaitType = 'ryanmen' | 'kanchan' | 'penchan' | 'shanpon' | 'tanki';

export interface ParsedSet {
  type: 'run' | 'triplet' | 'kan';
  /** Lowest kind for runs; the tile kind for triplets/kans. */
  baseKind: TileKind;
  /** Concealed for fu/ankou purposes. A triplet completed by ron is NOT concealed. */
  concealed: boolean;
  /** Contains the winning tile. */
  winning: boolean;
  meld?: Meld;
}

export interface StandardParse {
  kind: 'standard';
  sets: ParsedSet[];
  pairKind: TileKind;
  pairWinning: boolean;
  wait: WaitType;
  winningKind: TileKind;
}

export interface ChiitoiParse {
  kind: 'chiitoi';
  pairKinds: TileKind[];
  winningKind: TileKind;
}

export interface KokushiParse {
  kind: 'kokushi';
  thirteenWait: boolean;
  winningKind: TileKind;
}

export type Parse = StandardParse | ChiitoiParse | KokushiParse;

const KOKUSHI_KINDS = [0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33];

interface ConcealedSet {
  type: 'run' | 'triplet';
  baseKind: TileKind;
}

interface Decomposition {
  pairKind: TileKind;
  sets: ConcealedSet[];
}

/** Enumerate all pair + sets decompositions of a 34-kind count array. */
function decomposeCounts(counts: number[]): Decomposition[] {
  const results: Decomposition[] = [];
  const seen = new Set<string>();
  for (let pair = 0; pair < 34; pair++) {
    if (counts[pair] < 2) continue;
    counts[pair] -= 2;
    const sets: ConcealedSet[] = [];
    const searchFrom = (start: number): void => {
      let i = start;
      while (i < 34 && counts[i] === 0) i++;
      if (i === 34) {
        const key =
          pair +
          '|' +
          sets
            .map((s) => `${s.type}${s.baseKind}`)
            .sort()
            .join(',');
        if (!seen.has(key)) {
          seen.add(key);
          results.push({ pairKind: pair, sets: [...sets] });
        }
        return;
      }
      if (counts[i] >= 3) {
        counts[i] -= 3;
        sets.push({ type: 'triplet', baseKind: i });
        searchFrom(i);
        sets.pop();
        counts[i] += 3;
      }
      if (!isHonor(i) && numberOf(i) <= 7 && counts[i + 1] > 0 && counts[i + 2] > 0) {
        counts[i]--;
        counts[i + 1]--;
        counts[i + 2]--;
        sets.push({ type: 'run', baseKind: i });
        searchFrom(i);
        sets.pop();
        counts[i]++;
        counts[i + 1]++;
        counts[i + 2]++;
      }
    };
    searchFrom(0);
    counts[pair] += 2;
  }
  return results;
}

function meldToParsedSet(meld: Meld): ParsedSet {
  const kinds = meld.tiles.map((t) => t.kind).sort((a, b) => a - b);
  switch (meld.type) {
    case 'chi':
      return { type: 'run', baseKind: kinds[0], concealed: false, winning: false, meld };
    case 'pon':
      return { type: 'triplet', baseKind: kinds[0], concealed: false, winning: false, meld };
    case 'minkan':
      return { type: 'kan', baseKind: kinds[0], concealed: false, winning: false, meld };
    case 'ankan':
      return { type: 'kan', baseKind: kinds[0], concealed: true, winning: false, meld };
  }
}

function waitTypeForRun(baseKind: TileKind, winningKind: TileKind): WaitType {
  const pos = winningKind - baseKind;
  if (pos === 1) return 'kanchan';
  if (pos === 2 && numberOf(baseKind) === 1) return 'penchan'; // 1-2 waiting on 3
  if (pos === 0 && numberOf(baseKind) === 7) return 'penchan'; // 8-9 waiting on 7
  return 'ryanmen';
}

/**
 * Enumerate every way to read the hand as a winning hand, including every
 * placement of the winning tile (each placement scores differently).
 * `concealedCounts` covers the concealed tiles INCLUDING the winning tile.
 */
export function enumerateParses(
  concealedCounts: number[],
  winningKind: TileKind,
  melds: Meld[],
  winType: WinType,
): Parse[] {
  const parses: Parse[] = [];
  const meldSets = melds.map(meldToParsedSet);

  // Standard form: pair + 4 sets.
  for (const dec of decomposeCounts(concealedCounts)) {
    if (dec.sets.length + meldSets.length !== 4) continue;
    const placements = new Set<string>();
    dec.sets.forEach((set, index) => {
      let containsWin = false;
      if (set.type === 'triplet') containsWin = set.baseKind === winningKind;
      else containsWin = winningKind >= set.baseKind && winningKind <= set.baseKind + 2;
      if (!containsWin) return;
      const key = `${set.type}${set.baseKind}`;
      if (placements.has(key)) return; // identical set: same scoring either way
      placements.add(key);
      const sets: ParsedSet[] = dec.sets.map((s, i) => ({
        type: s.type,
        baseKind: s.baseKind,
        // A triplet completed by the ron tile counts as open for fu/ankou.
        concealed: !(i === index && s.type === 'triplet' && winType === 'ron'),
        winning: i === index,
      }));
      sets.push(...meldSets);
      parses.push({
        kind: 'standard',
        sets,
        pairKind: dec.pairKind,
        pairWinning: false,
        wait: set.type === 'triplet' ? 'shanpon' : waitTypeForRun(set.baseKind, winningKind),
        winningKind,
      });
    });
    if (dec.pairKind === winningKind) {
      const sets: ParsedSet[] = dec.sets.map((s) => ({
        type: s.type,
        baseKind: s.baseKind,
        concealed: true,
        winning: false,
      }));
      sets.push(...meldSets);
      parses.push({
        kind: 'standard',
        sets,
        pairKind: dec.pairKind,
        pairWinning: true,
        wait: 'tanki',
        winningKind,
      });
    }
  }

  // Seven pairs: closed hand, seven distinct pairs.
  if (melds.length === 0) {
    const pairKinds: TileKind[] = [];
    let valid = true;
    for (let k = 0; k < 34; k++) {
      if (concealedCounts[k] === 0) continue;
      if (concealedCounts[k] !== 2) {
        valid = false;
        break;
      }
      pairKinds.push(k);
    }
    if (valid && pairKinds.length === 7) {
      parses.push({ kind: 'chiitoi', pairKinds, winningKind });
    }
  }

  // Kokushi musou: closed hand, all 13 terminal/honor kinds with one pair.
  if (melds.length === 0) {
    let valid = true;
    let pairKind = -1;
    for (let k = 0; k < 34; k++) {
      const c = concealedCounts[k];
      if (c === 0) continue;
      if (!isTerminalOrHonor(k) || c > 2) {
        valid = false;
        break;
      }
      if (c === 2) {
        if (pairKind !== -1) {
          valid = false;
          break;
        }
        pairKind = k;
      }
    }
    if (valid && pairKind !== -1 && KOKUSHI_KINDS.every((k) => concealedCounts[k] >= 1)) {
      parses.push({
        kind: 'kokushi',
        // 13-sided wait: before winning, all 13 kinds were single (win tile forms the pair).
        thirteenWait: pairKind === winningKind,
        winningKind,
      });
    }
  }

  return parses;
}
