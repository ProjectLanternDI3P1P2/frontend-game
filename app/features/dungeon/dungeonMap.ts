/**
 * Decodes a floor sent by the Dungeon service into flat typed arrays, and
 * answers the questions the explorer asks about it thousands of times.
 *
 * ADR-FE-012 — Pure functions, no framework, no I/O.
 * ADR-FE-008 — These rules only PREDICT what the backend will accept, so that
 * a move can be shown before its response arrives. The backend decides.
 */
import type {
  CellTypeName,
  Direction,
  DungeonElement,
  DungeonMapResponse,
  DungeonRoom,
  MobState,
  Position,
} from "./types";

/** One byte per tile. The numbering is internal to the client. */
export const Cell = {
  Void: 0,
  Floor: 1,
  Wall: 2,
  Door: 3,
  Obstacle: 4,
  /** Blocks movement, drawn as a column. */
  Pillar: 5,
  /** Blocks movement, drawn as a fence. */
  Fence: 6,
  /** A door in a wall: walking into it, once the boss is defeated, goes down (see `goesDown`). */
  Gate: 7,
  /** A sewer grate in the floor: walkable. */
  Grate: 8,
  /** A pool of water, drawn animated: never walkable. */
  Water: 9,
  /** A pool of lava, the same water in red: never walkable. */
  Lava: 10,
  /** A stone tomb, two or three side by side: blocks movement. */
  Tomb: 11,
  /** Under a decoration of an easter-egg room: blocks movement, plain ground. */
  Decoration: 12,
} as const;

export type CellCode = (typeof Cell)[keyof typeof Cell];

const CODE_BY_NAME: Record<CellTypeName, CellCode> = {
  void: Cell.Void,
  floor: Cell.Floor,
  wall: Cell.Wall,
  door: Cell.Door,
  obstacle: Cell.Obstacle,
  pillar: Cell.Pillar,
  fence: Cell.Fence,
  gate: Cell.Gate,
  grate: Cell.Grate,
  water: Cell.Water,
  lava: Cell.Lava,
  tomb: Cell.Tomb,
  decoration: Cell.Decoration,
};

const NO_ROOM = -1;

export interface DecodedFloor {
  seed: string;
  floor: number;
  floorCount: number;
  isFinalFloor: boolean;
  width: number;
  height: number;
  /** Row-major, `cells[y * width + x]`. */
  cells: Uint8Array;
  /** Room whose interior holds the tile, or -1 (corridors, outer doors, walls, pits). */
  roomIdByCell: Int16Array;
  elementsByCell: ReadonlyMap<number, readonly DungeonElement[]>;
  rooms: readonly DungeonRoom[];
  elements: readonly DungeonElement[];
  entrance: Position;
}

export class DungeonContractError extends Error {
  override name = "DungeonContractError";
}

export function decodeFloor(map: DungeonMapResponse): DecodedFloor {
  const { width, height } = map;
  if (map.rows.length !== height) {
    throw new DungeonContractError(
      `Expected ${height} rows, received ${map.rows.length}.`,
    );
  }

  const cells = decodeCells(map, decodeLegend(map.legend));
  const roomIdByCell = assignRooms(map, cells);

  const elementsByCell = new Map<number, DungeonElement[]>();
  for (const element of map.elements) {
    const index = element.y * width + element.x;
    elementsByCell.set(index, [...(elementsByCell.get(index) ?? []), element]);
  }

  return {
    seed: map.seed,
    floor: map.floor,
    floorCount: map.floorCount,
    isFinalFloor: map.isFinalFloor,
    width,
    height,
    cells,
    roomIdByCell,
    elementsByCell,
    rooms: map.rooms,
    elements: map.elements,
    entrance: map.entrance,
  };
}

function decodeLegend(legend: DungeonMapResponse["legend"]): Map<string, CellCode> {
  const codeBySymbol = new Map<string, CellCode>();
  for (const [symbol, name] of Object.entries(legend)) {
    const code = CODE_BY_NAME[name];
    if (code === undefined) {
      throw new DungeonContractError(`Unknown cell type "${name}".`);
    }
    codeBySymbol.set(symbol, code);
  }
  return codeBySymbol;
}

function decodeCells(
  { width, height, rows }: DungeonMapResponse,
  codeBySymbol: ReadonlyMap<string, CellCode>,
): Uint8Array {
  const cells = new Uint8Array(width * height);
  rows.forEach((row, y) => {
    if (row.length !== width) {
      throw new DungeonContractError(
        `Row ${y} has ${row.length} tiles instead of ${width}.`,
      );
    }
    for (let x = 0; x < width; x++) {
      const code = codeBySymbol.get(row[x]!);
      if (code === undefined) {
        throw new DungeonContractError(`Unknown cell symbol "${row[x]}".`);
      }
      cells[y * width + x] = code;
    }
  });
  return cells;
}

/**
 * Same rule as the backend: pits and partition walls inside a room's bounds
 * do not belong to it.
 */
function assignRooms({ width, height, rooms }: DungeonMapResponse, cells: Uint8Array): Int16Array {
  const roomIdByCell = new Int16Array(width * height).fill(NO_ROOM);
  for (const room of rooms) {
    for (let y = room.y; y < room.y + room.height; y++) {
      for (let x = room.x; x < room.x + room.width; x++) {
        const index = y * width + x;
        if (cells[index] !== Cell.Void && cells[index] !== Cell.Wall) {
          roomIdByCell[index] = room.id;
        }
      }
    }
  }
  return roomIdByCell;
}

export function contains(floor: DecodedFloor, { x, y }: Position): boolean {
  return x >= 0 && y >= 0 && x < floor.width && y < floor.height;
}

/** Outside the floor reads as void, so neighbour lookups never need a guard. */
export function cellAt(floor: DecodedFloor, x: number, y: number): CellCode {
  return x >= 0 && y >= 0 && x < floor.width && y < floor.height
    ? (floor.cells[y * floor.width + x] as CellCode)
    : Cell.Void;
}

/** Same rule as the backend's CellTypeExtensions.IsWalkable: where the hero can stand. */
export function isWalkable(code: CellCode): boolean {
  return code === Cell.Floor || code === Cell.Door || code === Cell.Grate;
}

/**
 * Same rule as the backend's DungeonRun.MoveHero: walking into the gate, once the boss of the
 * floor is defeated, takes the party down to the next floor instead of moving it.
 */
export function goesDown(
  floor: DecodedFloor,
  position: Position,
  floorBossDefeated: boolean,
): boolean {
  return floorBossDefeated && cellAt(floor, position.x, position.y) === Cell.Gate;
}

function positionOf(floor: DecodedFloor, code: CellCode): Position | undefined {
  const index = floor.cells.indexOf(code);
  return index < 0 ? undefined : { x: index % floor.width, y: Math.floor(index / floor.width) };
}

/** Where the gate down stands; the last floor has none. */
export function gateOf(floor: DecodedFloor): Position | undefined {
  return positionOf(floor, Cell.Gate);
}

export function isWalkableAt(floor: DecodedFloor, position: Position): boolean {
  return isWalkable(cellAt(floor, position.x, position.y));
}

/**
 * The tiles a hero has stood on, from the run's `visitedTiles`: a base64
 * bitset in row order, tile `i = y * width + x` being bit `i % 8` of byte
 * `i / 8`. Empty for a run that has not moved since the bitset was added.
 */
export function decodeVisitedTiles(
  floor: Pick<DecodedFloor, "width" | "height">,
  encoded: string,
): Position[] {
  const bytes = atob(encoded);
  const count = Math.min(bytes.length * 8, floor.width * floor.height);
  const tiles: Position[] = [];
  for (let index = 0; index < count; index++) {
    if (bytes.codePointAt(index >> 3)! & (1 << (index & 7))) {
      tiles.push({ x: index % floor.width, y: Math.floor(index / floor.width) });
    }
  }
  return tiles;
}

export function roomAt(
  floor: DecodedFloor,
  position: Position,
): DungeonRoom | undefined {
  if (!contains(floor, position)) return undefined;
  const roomId = floor.roomIdByCell[position.y * floor.width + position.x]!;
  return roomId === NO_ROOM ? undefined : floor.rooms[roomId];
}

export function elementsAt(
  floor: DecodedFloor,
  position: Position,
): readonly DungeonElement[] {
  return floor.elementsByCell.get(position.y * floor.width + position.x) ?? [];
}

const OFFSETS: Record<Direction, Position> = {
  north: { x: 0, y: -1 },
  east: { x: 1, y: 0 },
  south: { x: 0, y: 1 },
  west: { x: -1, y: 0 },
};

/**
 * The two rooms joined by the corridor at the position, its doors included, lowest id first;
 * undefined in a room or off the walkable tiles. Corridors are straight and never meet
 * (FloorBuilder.CarveCorridors), so the walkable tiles outside any room reached from the
 * position lead to exactly two rooms.
 */
export function corridorAt(
  floor: DecodedFloor,
  position: Position,
): readonly [number, number] | undefined {
  if (!isWalkableAt(floor, position) || roomAt(floor, position)) return undefined;

  const roomIds = new Set<number>();
  const seen = new Set<number>();
  const pending = [position];
  while (pending.length > 0) {
    const tile = pending.pop()!;
    const index = tile.y * floor.width + tile.x;
    if (seen.has(index)) continue;
    seen.add(index);
    for (const offset of Object.values(OFFSETS)) {
      const next = { x: tile.x + offset.x, y: tile.y + offset.y };
      if (!isWalkableAt(floor, next)) continue;
      const room = roomAt(floor, next);
      if (room) roomIds.add(room.id);
      else pending.push(next);
    }
  }

  const [first, second] = [...roomIds].sort((a, b) => a - b);
  return first === undefined || second === undefined ? undefined : [first, second];
}

/**
 * The tiles mages announced they will jump to, only where the party has already looked:
 * a glow in the dark would give away a mage nobody has seen.
 */
export function revealedTeleports(
  mobs: readonly MobState[],
  revealed: Uint8Array,
  width: number,
): { id: string | number; x: number; y: number }[] {
  return mobs.flatMap(({ id, nextTeleport }) =>
    nextTeleport && revealed[nextTeleport.y * width + nextTeleport.x] === 1
      ? [{ id, x: nextTeleport.x, y: nextTeleport.y }]
      : [],
  );
}

export function step(position: Position, direction: Direction): Position {
  const offset = OFFSETS[direction];
  return { x: position.x + offset.x, y: position.y + offset.y };
}
