// デュエル状態の型と、状態を変更する純粋関数群。
// UI から独立させてテストしやすくしている。

export type PlayerId = 0 | 1;

export type LpOpKind = "damage" | "heal" | "halve" | "payHalf" | "set";

export interface HistoryEntry {
  id: string;
  player: PlayerId;
  kind: LpOpKind;
  /** damage / heal / set で指定された値。halve / payHalf では実際に減った量 */
  amount: number;
  before: number;
  after: number;
  at: number;
}

export type StatKind = "atk" | "def";

/**
 * 攻守の変化。
 * - original: 元々の攻撃力（守備力）を value にする
 * - set:      攻撃力（守備力）を value にする
 * - add:      攻撃力（守備力）を value だけ増減する（負数で減少）
 */
export interface StatModifier {
  id: string;
  stat: StatKind;
  type: "original" | "set" | "add";
  value: number;
  label: string;
}

export interface Counter {
  name: string;
  count: number;
}

export type CardKind = "monster" | "spellTrap";

export type SummonOrigin =
  | ""
  | "hand"
  | "deck"
  | "graveyard"
  | "banished"
  | "extra"
  | "other";

/** カードを置けるゾーン。index は持ち主から見て左から数える（エクストラモンスターゾーンは P1 から見て左から） */
export type ZoneArea = "main" | "spellTrap" | "field" | "extra";

export interface Zone {
  area: ZoneArea;
  index: number;
}

export const ZONE_COUNTS: Record<ZoneArea, number> = { main: 5, spellTrap: 5, field: 1, extra: 2 };

export function kindForArea(area: ZoneArea): CardKind {
  return area === "main" || area === "extra" ? "monster" : "spellTrap";
}

export interface FieldCard {
  id: string;
  owner: PlayerId;
  kind: CardKind;
  zone: Zone;
  /** 守備表示（モンスターのみ） */
  defense: boolean;
  /** 裏側表示（モンスターは裏側守備表示、魔法・罠はセット） */
  faceDown: boolean;
  name: string;
  baseAtk: number;
  baseDef: number;
  modifiers: StatModifier[];
  counters: Counter[];
  origin: SummonOrigin;
  note: string;
}

export interface DuelState {
  version: 1;
  initialLp: number;
  names: [string, string];
  lp: [number, number];
  history: HistoryEntry[];
  field: FieldCard[];
}

export const DEFAULT_INITIAL_LP = 8000;

export function createInitialState(
  initialLp = DEFAULT_INITIAL_LP,
  names: [string, string] = ["プレイヤー1", "プレイヤー2"],
): DuelState {
  return {
    version: 1,
    initialLp,
    names,
    lp: [initialLp, initialLp],
    history: [],
    field: [],
  };
}

/** LP の下限は 0、上限なし */
function clampLp(value: number): number {
  return Math.max(0, Math.trunc(value));
}

/** LP 操作後の値を計算する。半減系は切り上げ（LP1 → 1） */
export function computeLp(current: number, kind: LpOpKind, amount: number): number {
  switch (kind) {
    case "damage":
      return clampLp(current - amount);
    case "heal":
      return clampLp(current + amount);
    case "halve":
    case "payHalf":
      return Math.ceil(current / 2);
    case "set":
      return clampLp(amount);
  }
}

export interface LpOp {
  player: PlayerId;
  kind: LpOpKind;
  /** damage / heal / set で使う値。halve / payHalf では無視する */
  amount?: number;
}

/** 履歴 1 件ごとの ID と時刻。純粋性を保つため呼び出し側で作って渡す */
export interface EntryMeta {
  id: string;
  at: number;
}

export function applyLpOp(state: DuelState, op: LpOp, meta: EntryMeta): DuelState {
  const { player, kind, amount = 0 } = op;
  if ((kind === "damage" || kind === "heal") && amount <= 0) return state;
  const before = state.lp[player];
  const after = computeLp(before, kind, amount);
  const recorded = kind === "halve" || kind === "payHalf" ? before - after : amount;
  const lp: [number, number] = [...state.lp];
  lp[player] = after;
  return {
    ...state,
    lp,
    history: [
      ...state.history,
      { id: meta.id, player, kind, amount: recorded, before, after, at: meta.at },
    ],
  };
}

export function undo(state: DuelState): DuelState {
  const last = state.history.at(-1);
  if (!last) return state;
  const lp: [number, number] = [...state.lp];
  lp[last.player] = last.before;
  return { ...state, lp, history: state.history.slice(0, -1) };
}

/** 両者の LP を初期値に戻し、履歴とフィールドを消す */
export function reset(state: DuelState): DuelState {
  return createInitialState(state.initialLp, state.names);
}

/** 初期 LP と名前を変える。まだ操作していなければ現在の LP にもすぐ反映する */
export function applySettings(
  state: DuelState,
  initialLp: number,
  names: [string, string],
): DuelState {
  return state.history.length === 0
    ? { ...state, initialLp, names, lp: [initialLp, initialLp] }
    : { ...state, initialLp, names };
}

export function isDefeated(state: DuelState, player: PlayerId): boolean {
  return state.lp[player] <= 0;
}

/** 「P1: −1200 → 6800」形式の履歴表示 */
export function formatHistory(entry: HistoryEntry, names?: [string, string]): string {
  const who = names ? names[entry.player] : `P${entry.player + 1}`;
  const n = (v: number) => v.toLocaleString("ja-JP");
  switch (entry.kind) {
    case "damage":
      return `${who}: −${n(entry.amount)} → ${n(entry.after)}`;
    case "heal":
      return `${who}: +${n(entry.amount)} → ${n(entry.after)}`;
    case "halve":
      return `${who}: 半分にする (−${n(entry.amount)}) → ${n(entry.after)}`;
    case "payHalf":
      return `${who}: 半分を払う (−${n(entry.amount)}) → ${n(entry.after)}`;
    case "set":
      return `${who}: 直接指定 ${n(entry.before)} → ${n(entry.after)}`;
  }
}

/**
 * 現在の攻撃力・守備力を計算する。
 * 適用順: 元々の値の変更 → 「〇〇にする」 → 増減の合計。0 未満にはならない。
 * （同じ段階の変化が複数ある場合、original / set は後から適用したものが優先）
 */
export function computeStat(card: FieldCard, stat: StatKind): number {
  const mods = card.modifiers.filter((m) => m.stat === stat);
  const base = stat === "atk" ? card.baseAtk : card.baseDef;
  const original = mods.filter((m) => m.type === "original").at(-1)?.value ?? base;
  const setTo = mods.filter((m) => m.type === "set").at(-1)?.value;
  const added = mods.filter((m) => m.type === "add").reduce((s, m) => s + m.value, 0);
  return Math.max(0, (setTo ?? original) + added);
}

export function originalStat(card: FieldCard, stat: StatKind): number {
  const base = stat === "atk" ? card.baseAtk : card.baseDef;
  return (
    card.modifiers.filter((m) => m.stat === stat && m.type === "original").at(-1)?.value ?? base
  );
}

export function updateCard(
  state: DuelState,
  id: string,
  fn: (card: FieldCard) => FieldCard,
): DuelState {
  return { ...state, field: state.field.map((c) => (c.id === id ? fn(c) : c)) };
}

/** そのゾーンにあるカード。エクストラモンスターゾーンは共有なので owner を見ない */
export function findCardAt(field: FieldCard[], owner: PlayerId, zone: Zone): FieldCard | undefined {
  return field.find(
    (c) =>
      c.zone.area === zone.area &&
      c.zone.index === zone.index &&
      (zone.area === "extra" || c.owner === owner),
  );
}

/** owner が kind のカードを置ける空きゾーン（エクストラモンスターゾーンは除く） */
export function freeZones(field: FieldCard[], owner: PlayerId, kind: CardKind): Zone[] {
  const areas: ZoneArea[] = kind === "monster" ? ["main", "extra"] : ["spellTrap", "field"];
  return areas.flatMap((area) =>
    Array.from({ length: ZONE_COUNTS[area] }, (_, index) => ({ area, index })).filter(
      (z) => !findCardAt(field, owner, z),
    ),
  );
}

export function placeCard(state: DuelState, card: FieldCard): DuelState {
  if (findCardAt(state.field, card.owner, card.zone)) return state;
  return { ...state, field: [...state.field, card] };
}

export function removeCard(state: DuelState, id: string): DuelState {
  return { ...state, field: state.field.filter((c) => c.id !== id) };
}

export function addModifiers(card: FieldCard, modifiers: StatModifier[]): FieldCard {
  return { ...card, modifiers: [...card.modifiers, ...modifiers] };
}

export function removeModifier(card: FieldCard, modifierId: string): FieldCard {
  return { ...card, modifiers: card.modifiers.filter((m) => m.id !== modifierId) };
}

export function moveCard(state: DuelState, id: string, zone: Zone): DuelState {
  const card = state.field.find((c) => c.id === id);
  if (!card || kindForArea(zone.area) !== card.kind) return state;
  if (findCardAt(state.field, card.owner, zone)) return state;
  return updateCard(state, id, (c) => ({ ...c, zone }));
}

export function addCounter(card: FieldCard, name: string, delta: number): FieldCard {
  const trimmed = name.trim();
  if (!trimmed) return card;
  const exists = card.counters.some((c) => c.name === trimmed);
  const counters = exists
    ? card.counters.map((c) => (c.name === trimmed ? { ...c, count: c.count + delta } : c))
    : [...card.counters, { name: trimmed, count: delta }];
  return { ...card, counters: counters.filter((c) => c.count > 0) };
}
