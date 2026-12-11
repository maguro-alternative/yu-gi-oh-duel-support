import { describe, expect, test } from "vite-plus/test";
import {
  addCounter,
  addModifiers,
  applyLpOp,
  applySettings,
  computeStat,
  createInitialState,
  findCardAt,
  freeZones,
  moveCard,
  placeCard,
  removeCard,
  removeModifier,
  formatHistory,
  isDefeated,
  reset,
  setPair,
  undo,
  type FieldCard,
} from "./logic";
import { loadState, saveState, STORAGE_KEY } from "./storage";

const meta = { id: "h", at: 0 };

describe("LP 操作", () => {
  test("ダメージと回復", () => {
    let s = createInitialState();
    s = applyLpOp(s, { player: 0, kind: "damage", amount: 1200 }, meta);
    s = applyLpOp(s, { player: 1, kind: "heal", amount: 500 }, meta);
    expect(s.lp).toEqual([6800, 8500]);
    expect(formatHistory(s.history[0]!)).toBe("P1: −1,200 → 6,800");
  });

  test("LP は 0 未満にならず、0 で敗北", () => {
    const s = applyLpOp(createInitialState(), { player: 0, kind: "damage", amount: 99999 }, meta);
    expect(s.lp[0]).toBe(0);
    expect(isDefeated(s, 0)).toBe(true);
    expect(isDefeated(s, 1)).toBe(false);
  });

  test("半減は切り上げ（LP1 は 1 のまま）", () => {
    let s = createInitialState(8001);
    s = applyLpOp(s, { player: 0, kind: "halve" }, meta);
    expect(s.lp[0]).toBe(4001);
    s = applyLpOp(s, { player: 1, kind: "set", amount: 1 }, meta);
    s = applyLpOp(s, { player: 1, kind: "payHalf" }, meta);
    expect(s.lp[1]).toBe(1);
  });

  test("0 のダメージ・回復は記録しない", () => {
    const s = createInitialState();
    expect(applyLpOp(s, { player: 0, kind: "damage", amount: 0 }, meta)).toBe(s);
  });

  test("Undo で 1 つずつ戻る", () => {
    let s = createInitialState();
    s = applyLpOp(s, { player: 0, kind: "damage", amount: 1000 }, meta);
    s = applyLpOp(s, { player: 0, kind: "set", amount: 100 }, meta);
    s = undo(s);
    expect(s.lp[0]).toBe(7000);
    s = undo(s);
    expect(s.lp[0]).toBe(8000);
    expect(undo(s)).toBe(s);
  });

  test("同じ入力なら同じ結果（ID と時刻は引数で受け取る）", () => {
    const s = createInitialState();
    const op = { player: 0, kind: "damage", amount: 500 } as const;
    expect(applyLpOp(s, op, { id: "a", at: 123 })).toEqual(applyLpOp(s, op, { id: "a", at: 123 }));
    expect(applyLpOp(s, op, { id: "a", at: 123 }).history[0]).toMatchObject({ id: "a", at: 123 });
    expect(s.history).toEqual([]);
  });

  test("設定は操作前なら LP にも反映、操作後は初期値だけ変える", () => {
    const fresh = applySettings(createInitialState(), 4000, ["A", "B"]);
    expect(fresh.lp).toEqual([4000, 4000]);
    expect(fresh.names).toEqual(["A", "B"]);
    const started = applySettings(applyLpOp(createInitialState(), { player: 0, kind: "damage", amount: 100 }, meta), 4000, ["A", "B"]);
    expect(started.lp).toEqual([7900, 8000]);
    expect(started.initialLp).toBe(4000);
  });

  test("リセットは初期 LP と名前を保つ", () => {
    let s = createInitialState(4000, ["A", "B"]);
    s = applyLpOp(s, { player: 0, kind: "damage", amount: 1000 }, meta);
    s = reset(s);
    expect(s.lp).toEqual([4000, 4000]);
    expect(s.names).toEqual(["A", "B"]);
    expect(s.history).toEqual([]);
  });
});

describe("Pair", () => {
  test("setPair は指定したプレイヤーの値だけ差し替えた新しい Pair を返す", () => {
    const p = [1, 2] as const;
    expect(setPair(p, 0, 9)).toEqual([9, 2]);
    expect(setPair(p, 1, 9)).toEqual([1, 9]);
    expect(p).toEqual([1, 2]);
  });
});

describe("攻守計算", () => {
  const card: FieldCard = {
    id: "x",
    owner: 0,
    kind: "monster",
    zone: { area: "main", index: 0 },
    defense: false,
    faceDown: false,
    name: "テスト",
    baseAtk: 2500,
    baseDef: 2100,
    modifiers: [],
    counters: [],
    origin: "",
    note: "",
  };

  test("元々の値変更 → 〇〇にする → 増減の順", () => {
    const c: FieldCard = {
      ...card,
      modifiers: [
        { id: "1", stat: "atk", type: "add", value: 500, label: "" },
        { id: "2", stat: "atk", type: "original", value: 5000, label: "" },
        { id: "3", stat: "def", type: "set", value: 0, label: "" },
        { id: "4", stat: "def", type: "add", value: -300, label: "" },
      ],
    };
    expect(computeStat(c, "atk")).toBe(5500);
    expect(computeStat(c, "def")).toBe(0);
  });

  test("攻守変化の追加と取り消し", () => {
    let c = addModifiers(card, [
      { id: "a", stat: "atk", type: "add", value: 300, label: "" },
      { id: "b", stat: "def", type: "add", value: 300, label: "" },
    ]);
    expect(computeStat(c, "atk")).toBe(2800);
    c = removeModifier(c, "a");
    expect(c.modifiers.map((m) => m.id)).toEqual(["b"]);
    expect(card.modifiers).toEqual([]);
  });

  test("カウンターの増減", () => {
    let c = addCounter(card, "魔力カウンター", 2);
    c = addCounter(c, "魔力カウンター", -1);
    expect(c.counters).toEqual([{ name: "魔力カウンター", count: 1 }]);
    c = addCounter(c, "魔力カウンター", -1);
    expect(c.counters).toEqual([]);
  });
});

describe("ゾーン", () => {
  const monster = (owner: 0 | 1, area: "main" | "extra", index: number): FieldCard => ({
    id: `${owner}-${area}-${index}`,
    owner,
    kind: "monster",
    zone: { area, index },
    defense: false,
    faceDown: false,
    name: "M",
    baseAtk: 0,
    baseDef: 0,
    modifiers: [],
    counters: [],
    origin: "",
    note: "",
  });

  test("同じゾーンには置けないが、相手の同じ番号のゾーンには置ける", () => {
    let s = placeCard(createInitialState(), monster(0, "main", 2));
    expect(placeCard(s, { ...monster(0, "main", 2), id: "dup" })).toBe(s);
    s = placeCard(s, monster(1, "main", 2));
    expect(s.field).toHaveLength(2);
  });

  test("エクストラモンスターゾーンは両者で共有", () => {
    const s = placeCard(createInitialState(), monster(0, "extra", 0));
    expect(findCardAt(s.field, 1, { area: "extra", index: 0 })?.owner).toBe(0);
    expect(placeCard(s, monster(1, "extra", 0))).toBe(s);
    expect(freeZones(s.field, 1, "monster")).toContainEqual({ area: "extra", index: 1 });
    expect(freeZones(s.field, 1, "monster")).not.toContainEqual({ area: "extra", index: 0 });
  });

  test("カードを取り除く", () => {
    const s = placeCard(createInitialState(), monster(0, "main", 0));
    expect(removeCard(s, "0-main-0").field).toEqual([]);
    expect(s.field).toHaveLength(1);
  });

  test("空いている同じ種類のゾーンへだけ移動できる", () => {
    let s = placeCard(createInitialState(), monster(0, "main", 0));
    s = placeCard(s, monster(0, "main", 1));
    expect(moveCard(s, "0-main-0", { area: "main", index: 1 })).toBe(s);
    expect(moveCard(s, "0-main-0", { area: "spellTrap", index: 1 })).toBe(s);
    s = moveCard(s, "0-main-0", { area: "extra", index: 1 });
    expect(findCardAt(s.field, 0, { area: "extra", index: 1 })?.id).toBe("0-main-0");
  });
});

describe("保存", () => {
  test("保存したものを復元できる", () => {
    const mem = new Map<string, string>();
    const storage = {
      getItem: (k: string) => mem.get(k) ?? null,
      setItem: (k: string, v: string) => void mem.set(k, v),
    };
    const s = applyLpOp(createInitialState(), { player: 1, kind: "damage", amount: 300 }, meta);
    saveState(storage, s);
    expect(loadState(storage)).toEqual(s);
  });

  test("ゾーンの無い古いデータは空きゾーンに置き直す", () => {
    const old = createInitialState();
    const card = { id: "a", owner: 0, kind: "spellTrap", name: "X", baseAtk: 0, baseDef: 0, modifiers: [], counters: [], origin: "", note: "" };
    const raw = JSON.stringify({ ...old, field: [card, { ...card, id: "b" }] });
    const loaded = loadState({ getItem: () => raw });
    expect(loaded.field.map((c) => [c.zone, c.defense, c.faceDown])).toEqual([
      [{ area: "spellTrap", index: 0 }, false, false],
      [{ area: "spellTrap", index: 1 }, false, false],
    ]);
  });

  test("壊れたデータは初期状態にする", () => {
    const storage = { getItem: (k: string) => (k === STORAGE_KEY ? "{broken" : null) };
    expect(loadState(storage).lp).toEqual([8000, 8000]);
  });
});
