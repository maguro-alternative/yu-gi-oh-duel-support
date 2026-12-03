import { z } from "zod";
import { createInitialState, type DuelState } from "./logic";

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
    return parsed.success ? (parsed.data as DuelState) : createInitialState();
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
