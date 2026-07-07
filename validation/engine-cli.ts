/**
 * JSONL bridge for cross-validation: reads one request per line on stdin,
 * writes one result per line on stdout. Spawned by crosscheck.py via tsx.
 */
import * as readline from 'node:readline';
import { calculate } from '../src/engine';
import type { CalcOutput, Meld, MeldType, RuleConfig, WinContext, Wind } from '../src/engine';
import { parseTile, parseTiles } from '../src/engine/tiles';

interface Request {
  concealed: string;
  melds: { type: MeldType; tiles: string }[];
  winning: string;
  ctx: {
    winType: 'tsumo' | 'ron';
    roundWind: Wind;
    seatWind: Wind;
    riichi: 'none' | 'riichi' | 'double';
    ippatsu: boolean;
    dora: string;
    ura: string;
    honba: number;
    sticks: number;
    rinshan: boolean;
    chankan: boolean;
    lastTile: boolean;
    tenhou: boolean;
    chihou: boolean;
  };
  rules: Partial<RuleConfig>;
}

function respond(req: Request): object {
  const melds: Meld[] = req.melds.map((m) => ({ type: m.type, tiles: parseTiles(m.tiles) }));
  const ctx: WinContext = {
    winType: req.ctx.winType,
    roundWind: req.ctx.roundWind,
    seatWind: req.ctx.seatWind,
    riichi: req.ctx.riichi,
    ippatsu: req.ctx.ippatsu,
    doraIndicators: parseTiles(req.ctx.dora),
    uraDoraIndicators: parseTiles(req.ctx.ura),
    honba: req.ctx.honba,
    riichiSticks: req.ctx.sticks,
    rinshan: req.ctx.rinshan,
    chankan: req.ctx.chankan,
    lastTile: req.ctx.lastTile,
    tenhou: req.ctx.tenhou,
    chihou: req.ctx.chihou,
  };
  const result: CalcOutput = calculate(
    { concealed: parseTiles(req.concealed), melds, winningTile: parseTile(req.winning) },
    ctx,
    req.rules,
  );
  if (!result.ok) return { ok: false, error: result.error, detail: result.detail };
  return {
    ok: true,
    han: result.han,
    fu: result.fu,
    yakumanUnits: result.yakumanUnits,
    basePoints: result.basePoints,
    limit: result.limit,
    total: result.payments.total,
    yaku: result.yaku.map((y) => [y.id, y.yakuman ?? y.han]),
  };
}

const rl = readline.createInterface({ input: process.stdin, terminal: false });
rl.on('line', (line) => {
  if (line.trim() === '') return;
  try {
    console.log(JSON.stringify(respond(JSON.parse(line) as Request)));
  } catch (e) {
    console.log(JSON.stringify({ ok: false, error: 'exception', detail: String(e) }));
  }
});
