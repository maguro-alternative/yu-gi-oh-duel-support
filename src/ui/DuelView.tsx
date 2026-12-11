import { useEffect, useState } from "react";
import {
  applyLpOp,
  formatHistory,
  isDefeated,
  undo,
  type DuelState,
  type LpOpKind,
  type PlayerId,
} from "../duel/logic";
import { newId } from "../duel/id";
import { useAnimatedNumber } from "./useDuel";

const MAX_DIGITS = 7;
const SHORTCUTS = [100, 300, 500, 800, 1000, 1500, 2000, 3000];

interface Props {
  state: DuelState;
  setState: (fn: (s: DuelState) => DuelState) => void;
}

export function DuelView({ state, setState }: Props) {
  const [input, setInput] = useState("");
  const value = input === "" ? 0 : Number(input);

  const append = (digits: string) =>
    setInput((cur) => {
      const next = (cur + digits).replace(/^0+/, "");
      return next.slice(0, MAX_DIGITS);
    });

  const apply = (player: PlayerId, kind: LpOpKind) => {
    // 副作用（ID・時刻の取得）は updater の外で済ませ、updater は純粋に保つ
    const meta = { id: newId(), at: Date.now() };
    setState((s) => applyLpOp(s, { player, kind, amount: value }, meta));
    setInput("");
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest("input, textarea, select, [contenteditable]")) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        setState(undo);
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (/^[0-9]$/.test(e.key)) append(e.key);
      else if (e.key === "Backspace") setInput((cur) => cur.slice(0, -1));
      else if (e.key === "Escape" || e.key === "Delete") setInput("");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setState]);

  return (
    <div className="duel">
      <PlayerPanel state={state} player={0} canUseValue={value > 0} onApply={apply} />

      <section className="pad" aria-label="数値入力">
        <output className="pad-display" aria-live="polite">
          {value > 0 ? value.toLocaleString("ja-JP") : <span className="pad-placeholder">0</span>}
        </output>
        <div className="shortcuts">
          {SHORTCUTS.map((n) => (
            <button key={n} className="btn btn-chip" onClick={() => setInput(String(n))}>
              {n.toLocaleString("ja-JP")}
            </button>
          ))}
        </div>
        <div className="numpad">
          {["7", "8", "9", "4", "5", "6", "1", "2", "3", "0", "00", "000"].map((k) => (
            <button key={k} className="btn btn-key" onClick={() => append(k)}>
              {k}
            </button>
          ))}
          <button className="btn btn-key btn-sub" onClick={() => setInput("")}>
            クリア
          </button>
          <button className="btn btn-key btn-sub" onClick={() => setInput((c) => c.slice(0, -1))}>
            ⌫
          </button>
          <button
            className="btn btn-key btn-sub"
            onClick={() => setState(undo)}
            disabled={state.history.length === 0}
            title="直前の操作を取り消す（Ctrl/⌘ + Z）"
          >
            取り消し
          </button>
        </div>
        <p className="hint">キーボードの数字キーでも入力できます</p>
      </section>

      <PlayerPanel state={state} player={1} canUseValue={value > 0} onApply={apply} />

      <History state={state} onUndo={() => setState(undo)} />
    </div>
  );
}

interface PanelProps {
  state: DuelState;
  player: PlayerId;
  canUseValue: boolean;
  onApply: (player: PlayerId, kind: LpOpKind) => void;
}

function PlayerPanel({ state, player, canUseValue, onApply }: PanelProps) {
  const lp = state.lp[player];
  const shown = useAnimatedNumber(lp);
  const defeated = isDefeated(state, player);
  const last = state.history.findLast((h) => h.player === player);
  const flash = last ? (last.after < last.before ? "flash-down" : last.after > last.before ? "flash-up" : "") : "";

  return (
    <section className={`player p${player + 1} ${defeated ? "defeated" : ""}`} aria-label={state.names[player]}>
      <header className="player-name">{state.names[player]}</header>
      <div key={last?.id ?? "init"} className={`lp ${flash}`}>
        <span className="lp-label">LP</span>
        <span className="lp-value">{shown.toLocaleString("ja-JP")}</span>
      </div>
      {defeated && <div className="lose-badge">LOSE</div>}
      <div className="player-actions">
        <button className="btn btn-damage" disabled={!canUseValue} onClick={() => onApply(player, "damage")}>
          ダメージ −
        </button>
        <button className="btn btn-heal" disabled={!canUseValue} onClick={() => onApply(player, "heal")}>
          回復 ＋
        </button>
        <button className="btn" disabled={lp <= 0} onClick={() => onApply(player, "halve")}>
          半分にする
        </button>
        <button className="btn" disabled={lp <= 0} onClick={() => onApply(player, "payHalf")}>
          半分を払う
        </button>
        <button className="btn btn-wide" disabled={!canUseValue} onClick={() => onApply(player, "set")}>
          入力値に直接指定
        </button>
      </div>
    </section>
  );
}

function History({ state, onUndo }: { state: DuelState; onUndo: () => void }) {
  const items = [...state.history].reverse();
  return (
    <section className="history" aria-label="操作履歴">
      <header className="history-header">
        <h2>操作履歴</h2>
        <button className="btn btn-small" onClick={onUndo} disabled={items.length === 0}>
          直前を取り消す
        </button>
      </header>
      {items.length === 0 ? (
        <p className="empty">まだ操作はありません</p>
      ) : (
        <ol className="history-list">
          {items.map((h, i) => (
            <li key={h.id} className={`history-item p${h.player + 1} ${i === 0 ? "latest" : ""}`}>
              <span className="history-no">{state.history.length - i}</span>
              <span className="history-text">{formatHistory(h, state.names)}</span>
              <time className="history-time">
                {new Date(h.at).toLocaleTimeString("ja-JP", { hour: "2-digit", minute: "2-digit" })}
              </time>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
