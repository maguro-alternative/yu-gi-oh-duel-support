import { useEffect, useState } from "react";
import type { DuelState } from "../duel/logic";
import { Modal } from "./Modal";

function randomInt(maxExclusive: number): number {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return buf[0]! % maxExclusive;
}

/** コイントス・サイコロ。結果が出るまで短い演出を入れる */
export function RandomDialog({ mode, onClose }: { mode: "coin" | "dice"; onClose: () => void }) {
  const [rolling, setRolling] = useState(true);
  const [result, setResult] = useState(0);
  const [round, setRound] = useState(0);

  useEffect(() => {
    setRolling(true);
    const id = window.setTimeout(() => {
      setResult(mode === "coin" ? randomInt(2) : randomInt(6) + 1);
      setRolling(false);
    }, 700);
    return () => window.clearTimeout(id);
  }, [mode, round]);

  const isCoin = mode === "coin";
  return (
    <Modal
      title={isCoin ? "コイントス" : "サイコロ"}
      onClose={onClose}
      actions={
        <>
          <button className="btn" onClick={onClose}>
            閉じる
          </button>
          <button className="btn btn-gold" onClick={() => setRound((r) => r + 1)} disabled={rolling} autoFocus>
            もう一度
          </button>
        </>
      }
    >
      <div className="random-stage" aria-live="polite">
        {isCoin ? (
          <div className={`coin ${rolling ? "spinning" : result === 0 ? "heads" : "tails"}`}>
            {rolling ? "" : result === 0 ? "表" : "裏"}
          </div>
        ) : (
          <div className={`die ${rolling ? "spinning" : ""}`}>{rolling ? "" : <DiePips n={result} />}</div>
        )}
        <p className="random-result">{rolling ? "…" : isCoin ? (result === 0 ? "表" : "裏") : `${result} の目`}</p>
      </div>
    </Modal>
  );
}

const PIPS: Record<number, number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

function DiePips({ n }: { n: number }) {
  return (
    <div className="pips" aria-label={`${n}`}>
      {Array.from({ length: 9 }, (_, i) => (
        <span key={i} className={PIPS[n]?.includes(i) ? `pip ${n === 1 ? "pip-one" : ""}` : "pip-empty"} />
      ))}
    </div>
  );
}

const LP_PRESETS = [8000, 4000];

export function SettingsDialog({
  state,
  onSave,
  onClose,
}: {
  state: DuelState;
  onSave: (initialLp: number, names: [string, string]) => void;
  onClose: () => void;
}) {
  const [lp, setLp] = useState(String(state.initialLp));
  const [names, setNames] = useState<[string, string]>(state.names);
  const lpNum = Number(lp);
  const valid = Number.isInteger(lpNum) && lpNum > 0;
  const started = state.history.length > 0;

  return (
    <Modal
      title="設定"
      onClose={onClose}
      actions={
        <>
          <button className="btn" onClick={onClose}>
            キャンセル
          </button>
          <button
            className="btn btn-gold"
            disabled={!valid}
            onClick={() =>
              onSave(lpNum, [names[0].trim() || "プレイヤー1", names[1].trim() || "プレイヤー2"])
            }
          >
            保存
          </button>
        </>
      }
    >
      <div className="settings">
        <fieldset>
          <legend>初期ライフポイント</legend>
          <div className="settings-row">
            {LP_PRESETS.map((v) => (
              <button key={v} type="button" className={`btn btn-chip ${lpNum === v ? "on" : ""}`} onClick={() => setLp(String(v))}>
                {v.toLocaleString("ja-JP")}
              </button>
            ))}
            <input
              className="input num"
              inputMode="numeric"
              value={lp}
              aria-label="初期ライフポイント"
              onChange={(e) => setLp(e.target.value.replace(/\D/g, ""))}
            />
          </div>
          <p className="hint">
            {started
              ? "デュエル中のため、変更は次のリセットから反映されます。"
              : "まだ操作していないので、保存するとすぐに反映されます。"}
          </p>
        </fieldset>
        <fieldset>
          <legend>プレイヤー名</legend>
          {([0, 1] as const).map((i) => (
            <input
              key={i}
              className="input"
              value={names[i]}
              aria-label={`プレイヤー${i + 1}の名前`}
              onChange={(e) => {
                const next: [string, string] = [...names];
                next[i] = e.target.value;
                setNames(next);
              }}
            />
          ))}
        </fieldset>
      </div>
    </Modal>
  );
}
