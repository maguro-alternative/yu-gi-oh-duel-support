import { z } from "zod";
import {
  createInitialState,
  findCardAt,
  freeZones,
  kindForArea,
  ZONE_COUNTS,
  type DuelState,
  type FieldCard,
  type Zone,
} from "./logic";

export const STORAGE_KEY = "ygo-duel-support:v1";

const player = z.union([z.literal(0), z.literal(1)]);

const schema = z.object({
  version: z.literal(1),
  initialLp: z.number().int().positive(),
  names: z.tuple([z.string(), z.string()]),
  lp: z.tuple([z.number(), z.number()]),
  history: z.array(
    z.object({
      id: z.string(),
      player,
      kind: z.enum(["damage", "heal", "halve", "payHalf", "set"]),
      amount: z.number(),
      before: z.number(),
      after: z.number(),
      at: z.number(),
    }),
  ),
  field: z.array(
    z.object({
      id: z.string(),
      owner: player,
      kind: z.enum(["monster", "spellTrap"]),
      // ゾーン導入前のデータには無いので任意にし、読み込み時に補う
      zone: z
        .object({ area: z.enum(["main", "spellTrap", "field", "extra"]), index: z.number().int().min(0) })
        .optional(),
      defense: z.boolean().default(false),
      faceDown: z.boolean().default(false),
      name: z.string(),
      baseAtk: z.number(),
      baseDef: z.number(),
      modifiers: z.array(
        z.object({
          id: z.string(),
          stat: z.enum(["atk", "def"]),
          type: z.enum(["original", "set", "add"]),
          value: z.number(),
          label: z.string(),
        }),
      ),
      counters: z.array(z.object({ name: z.string(), count: z.number() })),
      origin: z.enum(["", "hand", "deck", "graveyard", "banished", "extra", "other"]),
      note: z.string(),
    }),
  ),
});

export function loadState(storage: Pick<Storage, "getItem"> | undefined): DuelState {
  try {
    const raw = storage?.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    const parsed = schema.safeParse(JSON.parse(raw));
    if (!parsed.success) return createInitialState();
    return { ...parsed.data, field: assignZones(parsed.data.field) } as DuelState;
  } catch {
    return createInitialState();
  }
}

export function saveState(storage: Pick<Storage, "setItem"> | undefined, state: DuelState): void {
  try {
    storage?.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // 容量超過やプライベートモードでは保存をあきらめる
  }
}

type LoadedCard = Omit<FieldCard, "zone"> & { zone?: FieldCard["zone"] };

/** ゾーンの無いカードを空きゾーンに置く。空きが無いカードや重なったカードは捨てる */
function assignZones(cards: readonly LoadedCard[]): readonly FieldCard[] {
  return cards.reduce<readonly FieldCard[]>((placed, card) => {
    const zone = resolveZone(placed, card);
    return zone ? [...placed, { ...card, zone }] : placed;
  }, []);
}

/** 置き済みのカード placed を踏まえて、card を置くゾーンを決める。置けなければ undefined */
function resolveZone(placed: readonly FieldCard[], card: LoadedCard): Zone | undefined {
  if (!card.zone) {
    return freeZones(placed, card.owner, card.kind).find((z) => z.area !== "extra");
  }
  const valid =
    card.zone.index < ZONE_COUNTS[card.zone.area] &&
    kindForArea(card.zone.area) === card.kind &&
    !findCardAt(placed, card.owner, card.zone);
  return valid ? card.zone : undefined;
}
