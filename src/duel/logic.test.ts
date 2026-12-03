import { describe, expect, test } from "vite-plus/test";
import {
  addCounter,
  applyLpOp,
  computeStat,
  createInitialState,
  formatHistory,
  isDefeated,
  reset,
  undo,
  type FieldCard,
} from "./logic";
import { loadState, saveState, STORAGE_KEY } from "./storage";

describe("LP 操作", () => {
  test("ダメージと回復", () => {
    let s = createInitialState();
    s = applyLpOp(s, 0, "damage", 1200);
    s = applyLpOp(s, 1, "heal", 500);
    expect(s.lp).toEqual([6800, 8500]);
    expect(formatHistory(s.history[0]!)).toBe("P1: −1,200 → 6,800");
  });

  test("LP は 0 未満にならず、0 で敗北", () => {
    const s = applyLpOp(createInitialState(), 0, "damage", 99999);
    expect(s.lp[0]).toBe(0);
    expect(isDefeated(s, 0)).toBe(true);
    expect(isDefeated(s, 1)).toBe(false);
  });

  test("半減は切り上げ（LP1 は 1 のまま）", () => {
    let s = createInitialState(8001);
    s = applyLpOp(s, 0, "halve");
    expect(s.lp[0]).toBe(4001);
    s = applyLpOp(s, 1, "set", 1);
    s = applyLpOp(s, 1, "payHalf");
    expect(s.lp[1]).toBe(1);
  });

  test("0 のダメージ・回復は記録しない", () => {
    const s = createInitialState();
    expect(applyLpOp(s, 0, "damage", 0)).toBe(s);
  });

  test("Undo で 1 つずつ戻る", () => {
    let s = createInitialState();
    s = applyLpOp(s, 0, "damage", 1000);
    s = applyLpOp(s, 0, "set", 100);
    s = undo(s);
    expect(s.lp[0]).toBe(7000);
    s = undo(s);
    expect(s.lp[0]).toBe(8000);
    expect(undo(s)).toBe(s);
  });

  test("リセットは初期 LP と名前を保つ", () => {
    let s = createInitialState(4000, ["A", "B"]);
    s = applyLpOp(s, 0, "damage", 1000);
    s = reset(s);
    expect(s.lp).toEqual([4000, 4000]);
    expect(s.names).toEqual(["A", "B"]);
    expect(s.history).toEqual([]);
  });
});

describe("攻守計算", () => {
  const card: FieldCard = {
    id: "x",
    owner: 0,
    kind: "monster",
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

  test("カウンターの増減", () => {
    let c = addCounter(card, "魔力カウンター", 2);
    c = addCounter(c, "魔力カウンター", -1);
    expect(c.counters).toEqual([{ name: "魔力カウンター", count: 1 }]);
    c = addCounter(c, "魔力カウンター", -1);
    expect(c.counters).toEqual([]);
  });
});

describe("保存", () => {
  test("保存したものを復元できる", () => {
    const mem = new Map<string, string>();
    const storage = {
      getItem: (k: string) => mem.get(k) ?? null,
      setItem: (k: string, v: string) => void mem.set(k, v),
    };
    const s = applyLpOp(createInitialState(), 1, "damage", 300);
    saveState(storage, s);
    expect(loadState(storage)).toEqual(s);
  });

  test("壊れたデータは初期状態にする", () => {
    const storage = { getItem: (k: string) => (k === STORAGE_KEY ? "{broken" : null) };
    expect(loadState(storage).lp).toEqual([8000, 8000]);
  });
});
