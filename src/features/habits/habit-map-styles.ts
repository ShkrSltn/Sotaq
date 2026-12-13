import type { HabitMapStyle } from '@/features/habits/types';
import { t, useLocale } from '@/i18n';
import {
  findDayCellAtPoint,
  getMonthVoronoi,
  type Vec2,
  type VoronoiDayCell,
} from '@/features/habits/voronoi';

export type HabitMapCell = {
  day: number;
  center: Vec2;
  hitCenter: Vec2;
  polygon?: Vec2[];
  pathD: string;
  /** Optional highlight facet path (used by Crystal style). */
  facetPathD?: string;
  /** Optional bounding rect for polished Grid tiles. */
  rect?: { x: number; y: number; w: number; h: number };
  /** Vertical bounds in SVG viewBox (0..100) for proportional liquid fills. */
  bounds?: { minY: number; maxY: number };
  /** Optional raw Voronoi cell reference for exact Voronoi hit-testing. */
  voronoiRef?: VoronoiDayCell;
};

export const GRID_WEEKDAYS_RU = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'] as const;

export const GRID_LAYOUT_METRICS = {
  padX: 3.5,
  gap: 2.1,
  headerY: 7.2,
  gridTop: 12.5,
  padBottom: 4,
} as const;

const LAYOUT_CACHE = new Map<string, HabitMapCell[]>();

function f(n: number): string {
  return n.toFixed(2);
}

function pointInPolygon(poly: Vec2[], x: number, y: number): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i, i += 1) {
    const xi = poly[i].x;
    const yi = poly[i].y;
    const xj = poly[j].x;
    const yj = poly[j].y;
    const intersect = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) {
      inside = !inside;
    }
  }
  return inside;
}

function buildSharpPolygonPath(poly: Vec2[]): string {
  if (poly.length < 3) {
    return '';
  }
  const parts = [`M ${f(poly[0].x)} ${f(poly[0].y)}`];
  for (let i = 1; i < poly.length; i += 1) {
    parts.push(`L ${f(poly[i].x)} ${f(poly[i].y)}`);
  }
  parts.push('Z');
  return parts.join(' ');
}

function buildRoundedRectPath(x: number, y: number, w: number, h: number, r: number): string {
  const cr = Math.min(r, w / 2, h / 2);
  return [
    `M ${f(x + cr)} ${f(y)}`,
    `L ${f(x + w - cr)} ${f(y)}`,
    `Q ${f(x + w)} ${f(y)} ${f(x + w)} ${f(y + cr)}`,
    `L ${f(x + w)} ${f(y + h - cr)}`,
    `Q ${f(x + w)} ${f(y + h)} ${f(x + w - cr)} ${f(y + h)}`,
    `L ${f(x + cr)} ${f(y + h)}`,
    `Q ${f(x)} ${f(y + h)} ${f(x)} ${f(y + h - cr)}`,
    `L ${f(x)} ${f(y + cr)}`,
    `Q ${f(x)} ${f(y)} ${f(x + cr)} ${f(y)}`,
    'Z',
  ].join(' ');
}

function computePolyYBounds(poly: Vec2[]): { minY: number; maxY: number } {
  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < poly.length; i += 1) {
    if (poly[i].y < minY) minY = poly[i].y;
    if (poly[i].y > maxY) maxY = poly[i].y;
  }
  if (!Number.isFinite(minY) || !Number.isFinite(maxY)) {
    return { minY: 0, maxY: 100 };
  }
  return { minY, maxY };
}

/**
 * 1. VORONOI (default)
 */
function buildVoronoiStyle(year: number, monthIndex: number, dayCount: number): HabitMapCell[] {
  const vCells = getMonthVoronoi(year, monthIndex, dayCount);
  return vCells.map((vc) => ({
    day: vc.day,
    center: vc.center,
    hitCenter: vc.site,
    pathD: vc.pathD,
    bounds: computePolyYBounds(vc.insetPolygon),
    voronoiRef: vc,
  }));
}

/**
 * 2. CRYSTAL (sharp low-poly faceted gems with light highlight facet)
 */
function buildCrystalStyle(year: number, monthIndex: number, dayCount: number): HabitMapCell[] {
  const vCells = getMonthVoronoi(year, monthIndex, dayCount);
  return vCells.map((vc) => {
    const poly = vc.insetPolygon;
    const pathD = buildSharpPolygonPath(poly);

    let facetPathD: string | undefined;
    if (poly.length >= 3) {
      let topIdx = 0;
      let bestScore = Infinity;
      for (let i = 0; i < poly.length; i += 1) {
        const score = poly[i].y + poly[i].x * 0.35;
        if (score < bestScore) {
          bestScore = score;
          topIdx = i;
        }
      }
      const v0 = poly[topIdx];
      const v1 = poly[(topIdx + 1) % poly.length];
      const vPrev = poly[(topIdx - 1 + poly.length) % poly.length];
      facetPathD = `M ${f(vc.center.x)} ${f(vc.center.y)} L ${f(vPrev.x)} ${f(vPrev.y)} L ${f(v0.x)} ${f(v0.y)} L ${f(v1.x)} ${f(v1.y)} Z`;
    }

    return {
      day: vc.day,
      center: vc.center,
      hitCenter: vc.site,
      pathD,
      facetPathD,
      bounds: computePolyYBounds(poly),
      voronoiRef: vc,
    };
  });
}

/**
 * 3. GRID (polished GitHub-style calendar grid with weekday header row)
 */
function buildGridStyle(year: number, monthIndex: number, dayCount: number): HabitMapCell[] {
  const firstJsDay = new Date(year, monthIndex, 1).getDay();
  const leading = firstJsDay === 0 ? 6 : firstJsDay - 1; // Monday = 0
  const totalRows = Math.ceil((leading + dayCount) / 7);

  const { padX, gap, gridTop, padBottom } = GRID_LAYOUT_METRICS;
  const availW = 100 - padX * 2;
  const availH = 100 - gridTop - padBottom;
  const cellW = (availW - gap * 6) / 7;
  const cellH = Math.min(cellW * 1.06, (availH - gap * (totalRows - 1)) / totalRows);
  const totalGridH = totalRows * cellH + (totalRows - 1) * gap;
  const startY = gridTop + (availH - totalGridH) / 2;

  const cells: HabitMapCell[] = [];
  for (let i = 0; i < dayCount; i += 1) {
    const slot = leading + i;
    const col = slot % 7;
    const row = Math.floor(slot / 7);
    const x = padX + col * (cellW + gap);
    const y = startY + row * (cellH + gap);
    const cx = x + cellW / 2;
    const cy = y + cellH / 2;

    const poly: Vec2[] = [
      { x, y },
      { x: x + cellW, y },
      { x: x + cellW, y: y + cellH },
      { x, y: y + cellH },
    ];

    cells.push({
      day: i + 1,
      center: { x: cx, y: cy },
      hitCenter: { x: cx, y: cy },
      polygon: poly,
      rect: { x, y, w: cellW, h: cellH },
      pathD: buildRoundedRectPath(x, y, cellW, cellH, 2.6),
    });
  }

  return cells;
}

export function getMonthMapCells(
  style: HabitMapStyle,
  year: number,
  monthIndex: number,
  dayCount: number,
): HabitMapCell[] {
  const key = `${style}-${year}-${monthIndex}-${dayCount}`;
  const cached = LAYOUT_CACHE.get(key);
  if (cached) {
    return cached;
  }

  let result: HabitMapCell[];
  switch (style) {
    case 'crystal':
      result = buildCrystalStyle(year, monthIndex, dayCount);
      break;
    case 'grid':
      result = buildGridStyle(year, monthIndex, dayCount);
      break;
    case 'voronoi':
    default:
      result = buildVoronoiStyle(year, monthIndex, dayCount);
      break;
  }

  LAYOUT_CACHE.set(key, result);
  return result;
}

export function hitTestMapCell(
  cells: HabitMapCell[],
  style: HabitMapStyle,
  vx: number,
  vy: number,
): HabitMapCell | null {
  if (cells.length === 0) {
    return null;
  }

  if ((style === 'voronoi' || style === 'crystal') && cells[0].voronoiRef) {
    const vCells = cells.map((c) => c.voronoiRef!);
    const hit = findDayCellAtPoint(vCells, vx, vy);
    if (!hit) {
      return null;
    }
    return cells[hit.day - 1] ?? null;
  }

  for (let i = 0; i < cells.length; i += 1) {
    const poly = cells[i].polygon;
    if (poly && pointInPolygon(poly, vx, vy)) {
      return cells[i];
    }
  }

  return null;
}
