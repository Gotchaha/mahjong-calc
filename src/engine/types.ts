/**
 * Core data types for the riichi mahjong scoring engine.
 *
 * Tile kinds are integers 0..33:
 *   0-8   man (characters) 1-9
 *   9-17  pin (circles) 1-9
 *   18-26 sou (bamboo) 1-9
 *   27-30 winds: East, South, West, North
 *   31-33 dragons: haku (white), hatsu (green), chun (red)
 */

export type TileKind = number;

export interface Tile {
  kind: TileKind;
  /** Red five (aka dora). Only valid for the 5 of each numbered suit. */
  red: boolean;
}

/** 0 = East, 1 = South, 2 = West, 3 = North. Seat wind East means dealer. */
export type Wind = 0 | 1 | 2 | 3;

export type MeldType = 'chi' | 'pon' | 'minkan' | 'ankan';

export interface Meld {
  type: MeldType;
  /** 3 tiles for chi/pon, 4 for kans. Chi tiles must form a run (any order). */
  tiles: Tile[];
}

export interface HandInput {
  /** Concealed tiles excluding the winning tile. Length must be 13 - 3 * melds.length. */
  concealed: Tile[];
  melds: Meld[];
  winningTile: Tile;
}

export type WinType = 'tsumo' | 'ron';

export interface WinContext {
  winType: WinType;
  roundWind: Wind;
  seatWind: Wind;
  riichi: 'none' | 'riichi' | 'double';
  ippatsu: boolean;
  doraIndicators: Tile[];
  /** Only counted when riichi was declared. */
  uraDoraIndicators: Tile[];
  honba: number;
  /** Riichi sticks on the table collected by the winner (excluding honba). */
  riichiSticks: number;
  /** Win on the replacement tile after a kan (tsumo only). */
  rinshan: boolean;
  /** Robbing a kan (ron only). */
  chankan: boolean;
  /** Last wall tile (haitei when tsumo) or last discard (houtei when ron). */
  lastTile: boolean;
  /** Dealer wins on the very first draw with no calls made. */
  tenhou: boolean;
  /** Non-dealer wins on the first uninterrupted draw with no calls made. */
  chihou: boolean;
}

export interface RuleConfig {
  /** Open tanyao allowed. */
  kuitan: boolean;
  /** Round 4 han 30 fu and 3 han 60 fu up to mangan. */
  kiriageMangan: boolean;
  /** 13+ han counts as yakuman; otherwise capped at sanbaiman. */
  kazoeYakuman: boolean;
  /** Multiple yakuman stack (e.g. daisangen + tsuuiisou). */
  multipleYakuman: boolean;
  /** Suuankou tanki, kokushi 13-wait, junsei chuuren and daisuushi count double. */
  doubleYakuman: boolean;
  /** Fu for a pair of the double wind (both seat and round wind). */
  doubleWindPairFu: 2 | 4;
}

export type YakuId =
  | 'riichi'
  | 'doubleRiichi'
  | 'ippatsu'
  | 'menzenTsumo'
  | 'pinfu'
  | 'tanyao'
  | 'iipeiko'
  | 'yakuhaiHaku'
  | 'yakuhaiHatsu'
  | 'yakuhaiChun'
  | 'yakuhaiSeatWind'
  | 'yakuhaiRoundWind'
  | 'sanshokuDoujun'
  | 'ittsu'
  | 'chanta'
  | 'chiitoitsu'
  | 'toitoi'
  | 'sanankou'
  | 'sankantsu'
  | 'sanshokuDoukou'
  | 'honroutou'
  | 'shousangen'
  | 'honitsu'
  | 'junchan'
  | 'ryanpeikou'
  | 'chinitsu'
  | 'rinshan'
  | 'chankan'
  | 'haitei'
  | 'houtei'
  | 'dora'
  | 'uraDora'
  | 'akaDora'
  // yakuman
  | 'kokushi'
  | 'kokushi13Wait'
  | 'suuankou'
  | 'suuankouTanki'
  | 'daisangen'
  | 'shousuushi'
  | 'daisuushi'
  | 'tsuuiisou'
  | 'chinroutou'
  | 'ryuuiisou'
  | 'chuuren'
  | 'junseiChuuren'
  | 'suukantsu'
  | 'tenhou'
  | 'chihou';

export interface YakuHit {
  id: YakuId;
  /** Han value for regular yaku; 0 for yakuman hits. */
  han: number;
  /** Yakuman units (1 or 2); absent for regular yaku. */
  yakuman?: number;
}

export type FuItemType =
  'base' | 'chiitoitsu' | 'menzenRon' | 'tsumo' | 'meld' | 'pair' | 'wait' | 'openPinfu';

export interface FuItem {
  type: FuItemType;
  fu: number;
  /** For 'meld': the set it refers to, as sorted tile kinds. */
  kinds?: TileKind[];
  /** For 'meld': which kind of set earned the fu. */
  meldKind?: 'minko' | 'anko' | 'minkan' | 'ankan';
  /** For 'meld': terminal/honor set (doubles the fu). */
  yaochuu?: boolean;
  /** For 'wait': which closed wait earned the 2 fu. */
  waitType?: 'kanchan' | 'penchan' | 'tanki';
  /** For 'pair': why the pair earned fu. */
  pairReason?: 'dragon' | 'seatWind' | 'roundWind' | 'doubleWind';
}

export type LimitTier =
  'none' | 'mangan' | 'haneman' | 'baiman' | 'sanbaiman' | 'kazoeYakuman' | 'yakuman';

export interface Payments {
  /** Everything the winner receives, including honba and riichi sticks. */
  total: number;
  /** Ron: what the discarder pays (includes honba). */
  fromDiscarder?: number;
  /** Non-dealer tsumo: what the dealer pays (includes honba share). */
  fromDealer?: number;
  /** Tsumo: what each non-dealer pays (includes honba share). */
  fromNonDealer?: number;
}

export interface ScoreResult {
  ok: true;
  yaku: YakuHit[];
  /** Total han including dora; 0 for yakuman hands. */
  han: number;
  /** Total yakuman units; 0 for regular hands. */
  yakumanUnits: number;
  /** Rounded fu. 0 for yakuman/kokushi hands where fu is irrelevant. */
  fu: number;
  fuItems: FuItem[];
  limit: LimitTier;
  basePoints: number;
  payments: Payments;
}

export type CalcErrorCode = 'invalid-hand' | 'invalid-context' | 'not-winning' | 'no-yaku';

export interface CalcError {
  ok: false;
  error: CalcErrorCode;
  detail?: string;
}

export type CalcOutput = ScoreResult | CalcError;
