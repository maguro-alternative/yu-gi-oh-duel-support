import { useState } from "react";
import { reset } from "../src/duel/logic";
import { DuelView } from "../src/ui/DuelView";
import { FieldView } from "../src/ui/FieldView";
import { ConfirmDialog } from "../src/ui/Modal";
import { RulesView } from "../src/ui/RulesView";
import { RandomDialog, SettingsDialog } from "../src/ui/Tools";
import { useDuel } from "../src/ui/useDuel";
import "../src/ui/styles.css";

type Tab = "duel" | "field" | "rules";
type Dialog = null | "reset" | "coin" | "dice" | "settings";

const TABS: [Tab, string][] = [
  ["duel", "ライフ"],
  ["field", "フィールド"],
  ["rules", "ルール"],
];

export default function HomePage() {
  const [state, setState] = useDuel();
  const [tab, setTab] = useState<Tab>("duel");
  const [dialog, setDialog] = useState<Dialog>(null);
  const close = () => setDialog(null);

  return (
    <div className="app">
      <header className="topbar">
        <h1 className="logo">
          <span className="logo-mark" aria-hidden="true">◆</span>
          デュエルサポート
        </h1>
        <nav className="tabs" role="tablist">
          {TABS.map(([id, label]) => (
            <button
              key={id}
              role="tab"
              aria-selected={tab === id}
              className={`tab ${tab === id ? "on" : ""}`}
              onClick={() => setTab(id)}
            >
              {label}
            </button>
          ))}
        </nav>
        <div className="tools">
          <button className="btn btn-tool" onClick={() => setDialog("coin")}>
            コイン
          </button>
          <button className="btn btn-tool" onClick={() => setDialog("dice")}>
            サイコロ
          </button>
          <button className="btn btn-tool" onClick={() => setDialog("settings")}>
            設定
          </button>
          <button className="btn btn-tool btn-danger" onClick={() => setDialog("reset")}>
            リセット
          </button>
        </div>
      </header>

      <main className="main">
        {tab === "duel" && <DuelView state={state} setState={setState} />}
        {tab === "field" && <FieldView state={state} setState={setState} />}
        {tab === "rules" && <RulesView />}
      </main>

      {dialog === "reset" && (
        <ConfirmDialog
          title="デュエルをリセット"
          message={`両者のライフポイントを ${state.initialLp.toLocaleString("ja-JP")} に戻し、操作履歴とフィールドの記録を消します。この操作は取り消せません。`}
          confirmLabel="リセットする"
          onCancel={close}
          onConfirm={() => {
            setState(reset);
            close();
          }}
        />
      )}
      {(dialog === "coin" || dialog === "dice") && <RandomDialog mode={dialog} onClose={close} />}
      {dialog === "settings" && (
        <SettingsDialog
          state={state}
          onClose={close}
          onSave={(initialLp, names) => {
            setState((s) =>
              s.history.length === 0
                ? { ...s, initialLp, names, lp: [initialLp, initialLp] }
                : { ...s, initialLp, names },
            );
            close();
          }}
        />
      )}
    </div>
  );
}
