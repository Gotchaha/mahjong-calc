import type { Tile } from '../engine';
import { formatTile, numberOf, suitOf } from '../engine/tiles';

const assets = import.meta.glob('../assets/tiles/*.svg', {
  eager: true,
  import: 'default',
}) as Record<string, string>;

function asset(name: string): string {
  return assets[`../assets/tiles/${name}.svg`];
}

const FRONT = asset('Front');
const BACK = asset('Back');
const HONOR_NAMES = ['Ton', 'Nan', 'Shaa', 'Pei', 'Haku', 'Hatsu', 'Chun'];
const SUIT_NAMES = { m: 'Man', p: 'Pin', s: 'Sou' } as const;

function faceAsset(tile: Tile): string {
  const suit = suitOf(tile.kind);
  if (suit === 'z') return asset(HONOR_NAMES[tile.kind - 27]);
  const name = `${SUIT_NAMES[suit]}${numberOf(tile.kind)}`;
  return asset(tile.red ? `${name}-Dora` : name);
}

export interface TileImageProps {
  /** Omit to render a face-down tile. */
  tile?: Tile;
  rotated?: boolean;
  size?: 'palette' | 'hand' | 'small';
  onClick?: () => void;
  disabled?: boolean;
  selected?: boolean;
  title?: string;
}

export function TileImage({
  tile,
  rotated,
  size = 'hand',
  onClick,
  disabled,
  selected,
  title,
}: TileImageProps) {
  const inner = tile ? (
    <>
      <img src={FRONT} alt="" draggable={false} />
      <img src={faceAsset(tile)} alt={formatTile(tile)} draggable={false} />
    </>
  ) : (
    <img src={BACK} alt="face-down" draggable={false} />
  );
  const className = [
    'tile',
    `tile-${size}`,
    rotated ? 'tile-rotated' : '',
    selected ? 'tile-selected' : '',
  ]
    .filter(Boolean)
    .join(' ');
  if (!onClick) {
    return <span className={className}>{inner}</span>;
  }
  return (
    <button type="button" className={className} onClick={onClick} disabled={disabled} title={title}>
      {inner}
    </button>
  );
}
