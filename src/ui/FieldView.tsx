import { useState } from "react";
import {
  addCounter,
  computeStat,
  newId,
  originalStat,
  updateCard,
  type CardKind,
  type DuelState,
  type FieldCard,
  type PlayerId,
  type StatKind,
  type StatModifier,
  type SummonOrigin,
} from "../duel/logic";
import { ConfirmDialog } from "./Modal";

export const ORIGIN_LABELS: Record<SummonOrigin, string> = {
  "": "未設定",
  hand: "手札",
  deck: "デッキ",
  graveyard: "墓地",
  banished: "除外",
  extra: "エクストラデッキ",
  other: "その他",
};

const MOD_TYPE_LABELS: Record<StatModifier["type"], string> = {
  add: "増減する",
  set: "〇〇にする",
  original: "元々の値を〇〇にする",
};

const COUNTER_PRESETS = ["魔力カウンター", "楔カウンター", "毒カウンター"];

interface Props {
  state: DuelState;
  setState: (fn: (s: DuelState) => DuelState) => void;
}

export function FieldView({ state, setState }: Props) {
  return (
    <div className="field">
      <p className="field-intro">
        フィールドのカードを登録し、攻守の変化・カウンター・召喚元を記録できます。
        カード効果の自動処理はしないので、効果の内容に合わせて手で入力してください。
      </p>
      <div className="field-columns">
        {([0, 1] as PlayerId[]).map((p) => (
          <section key={p} className={`field-col p${p + 1}`} aria-label={`${state.names[p]}のフィールド`}>
            <h2 className="field-col-title">{state.names[p]}のフィールド</h2>
            <AddCardForm
              onAdd={(card) => setState((s) => ({ ...s, field: [...s.field, { ...card, owner: p }] }))}
            />
            {state.field.filter((c) => c.owner === p).length === 0 && (
              <p className="empty">カードはありません</p>
            )}
            {state.field
              .filter((c) => c.owner === p)
              .map((card) => (
                <CardView
                  key={card.id}
                  card={card}
                  onChange={(fn) => setState((s) => updateCard(s, card.id, fn))}
                  onRemove={() => setState((s) => ({ ...s, field: s.field.filter((c) => c.id !== card.id) }))}
                />
              ))}
          </section>
        ))}
      </div>
    </div>
  );
}

function AddCardForm({ onAdd }: { onAdd: (card: FieldCard) => void }) {
  const [name, setName] = useState("");
  const [kind, setKind] = useState<CardKind>("monster");
  const [atk, setAtk] = useState("");
  const [def, setDef] = useState("");
  const [origin, setOrigin] = useState<SummonOrigin>("");

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    onAdd({
      id: newId(),
      owner: 0,
      kind,
      name: name.trim() || (kind === "monster" ? "モンスター" : "魔法・罠"),
      baseAtk: Number(atk) || 0,
      baseDef: Number(def) || 0,
      modifiers: [],
      counters: [],
      origin: kind === "monster" ? origin : "",
      note: "",
    });
    setName("");
    setAtk("");
    setDef("");
    setOrigin("");
  };

  return (
    <form className="add-card" onSubmit={submit}>
      <div className="seg" role="radiogroup" aria-label="カードの種類">
        <button type="button" className={`seg-btn ${kind === "monster" ? "on" : ""}`} onClick={() => setKind("monster")}>
          モンスター
        </button>
        <button type="button" className={`seg-btn ${kind === "spellTrap" ? "on" : ""}`} onClick={() => setKind("spellTrap")}>
          魔法・罠
        </button>
      </div>
      <input className="input" placeholder="カード名（任意）" value={name} onChange={(e) => setName(e.target.value)} />
      {kind === "monster" && (
        <div className="add-card-row">
          <label>
            ATK
            <input className="input num" inputMode="numeric" value={atk} onChange={(e) => setAtk(e.target.value.replace(/\D/g, ""))} />
          </label>
          <label>
            DEF
            <input className="input num" inputMode="numeric" value={def} onChange={(e) => setDef(e.target.value.replace(/\D/g, ""))} />
          </label>
          <label>
            召喚元
            <select className="input" value={origin} onChange={(e) => setOrigin(e.target.value as SummonOrigin)}>
              {Object.entries(ORIGIN_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}
      <button className="btn btn-gold" type="submit">
        フィールドに置く
      </button>
    </form>
  );
}

interface CardProps {
  card: FieldCard;
  onChange: (fn: (c: FieldCard) => FieldCard) => void;
  onRemove: () => void;
}

function CardView({ card, onChange, onRemove }: CardProps) {
  const [confirming, setConfirming] = useState(false);
  const [counterName, setCounterName] = useState("");

  return (
    <article className={`card card-${card.kind}`}>
      <header className="card-head">
        <input
          className="card-name"
          value={card.name}
          aria-label="カード名"
          onChange={(e) => onChange((c) => ({ ...c, name: e.target.value }))}
        />
        <button className="btn btn-small" onClick={() => setConfirming(true)}>
          フィールドから離す
        </button>
      </header>

      {card.kind === "monster" && (
        <>
          <div className="stats">
            <Stat card={card} stat="atk" />
            <Stat card={card} stat="def" />
          </div>
          <label className="card-origin">
            召喚元
            <select
              className="input"
              value={card.origin}
              onChange={(e) => onChange((c) => ({ ...c, origin: e.target.value as SummonOrigin }))}
            >
              {Object.entries(ORIGIN_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
          <ModifierList card={card} onChange={onChange} />
        </>
      )}

      <div className="counters">
        <h3>カウンター</h3>
        {card.counters.map((ct) => (
          <div key={ct.name} className="counter">
            <span className="counter-name">{ct.name}</span>
            <button className="btn btn-small" onClick={() => onChange((c) => addCounter(c, ct.name, -1))} aria-label={`${ct.name}を1つ取り除く`}>
              −
            </button>
            <span className="counter-count">{ct.count}</span>
            <button className="btn btn-small" onClick={() => onChange((c) => addCounter(c, ct.name, 1))} aria-label={`${ct.name}を1つ置く`}>
              ＋
            </button>
          </div>
        ))}
        <form
          className="counter-add"
          onSubmit={(e) => {
            e.preventDefault();
            onChange((c) => addCounter(c, counterName, 1));
            setCounterName("");
          }}
        >
          <input
            className="input"
            list="counter-presets"
            placeholder="カウンター名"
            value={counterName}
            onChange={(e) => setCounterName(e.target.value)}
          />
          <datalist id="counter-presets">
            {COUNTER_PRESETS.map((n) => (
              <option key={n} value={n} />
            ))}
          </datalist>
          <button className="btn btn-small" type="submit" disabled={!counterName.trim()}>
            置く
          </button>
        </form>
      </div>

      <textarea
        className="input card-note"
        placeholder="メモ（装備しているカード、効果の期限など）"
        value={card.note}
        rows={2}
        onChange={(e) => onChange((c) => ({ ...c, note: e.target.value }))}
      />

      {confirming && (
        <ConfirmDialog
          title="フィールドから離す"
          message={`「${card.name}」をフィールドから取り除きます。記録した攻守の変化やカウンターも消えます。`}
          confirmLabel="取り除く"
          onCancel={() => setConfirming(false)}
          onConfirm={onRemove}
        />
      )}
    </article>
  );
}

function Stat({ card, stat }: { card: FieldCard; stat: StatKind }) {
  const value = computeStat(card, stat);
  const original = originalStat(card, stat);
  const base = stat === "atk" ? card.baseAtk : card.baseDef;
  const diff = value > base ? "up" : value < base ? "down" : "";
  return (
    <div className={`stat ${diff}`}>
      <span className="stat-label">{stat === "atk" ? "ATK" : "DEF"}</span>
      <span className="stat-value">{value.toLocaleString("ja-JP")}</span>
      <span className="stat-base">
        元々 {original.toLocaleString("ja-JP")}
        {original !== base && `（カード記載 ${base.toLocaleString("ja-JP")}）`}
      </span>
    </div>
  );
}

function ModifierList({ card, onChange }: { card: FieldCard; onChange: CardProps["onChange"] }) {
  const [stat, setStat] = useState<StatKind | "both">("atk");
  const [type, setType] = useState<StatModifier["type"]>("add");
  const [sign, setSign] = useState<1 | -1>(1);
  const [value, setValue] = useState("");
  const [label, setLabel] = useState("");

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    if (value === "") return;
    const v = Number(value) * (type === "add" ? sign : 1);
    const stats: StatKind[] = stat === "both" ? ["atk", "def"] : [stat];
    onChange((c) => ({
      ...c,
      modifiers: [...c.modifiers, ...stats.map((s) => ({ id: newId(), stat: s, type, value: v, label: label.trim() }))],
    }));
    setValue("");
    setLabel("");
  };

  const describe = (m: StatModifier) => {
    const s = m.stat === "atk" ? "攻撃力" : "守備力";
    const n = Math.abs(m.value).toLocaleString("ja-JP");
    if (m.type === "add") return `${s} ${m.value >= 0 ? "+" : "−"}${n}`;
    if (m.type === "set") return `${s}を${n}にする`;
    return `元々の${s}を${n}にする`;
  };

  return (
    <div className="mods">
      <h3>攻守の変化</h3>
      {card.modifiers.length > 0 && (
        <ul className="mod-list">
          {card.modifiers.map((m) => (
            <li key={m.id} className={`mod mod-${m.type}`}>
              <span>
                {describe(m)}
                {m.label && <span className="mod-label">（{m.label}）</span>}
              </span>
              <button
                className="btn btn-small"
                aria-label="この変化を取り消す"
                onClick={() => onChange((c) => ({ ...c, modifiers: c.modifiers.filter((x) => x.id !== m.id) }))}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
      <form className="mod-add" onSubmit={add}>
        <select className="input" value={stat} onChange={(e) => setStat(e.target.value as StatKind | "both")} aria-label="対象">
          <option value="atk">攻撃力</option>
          <option value="def">守備力</option>
          <option value="both">攻撃力と守備力</option>
        </select>
        <select className="input" value={type} onChange={(e) => setType(e.target.value as StatModifier["type"])} aria-label="変化の種類">
          {Object.entries(MOD_TYPE_LABELS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        {type === "add" && (
          <button type="button" className="btn btn-small" onClick={() => setSign((s) => (s === 1 ? -1 : 1))} aria-label="増加と減少を切り替える">
            {sign === 1 ? "+" : "−"}
          </button>
        )}
        <input
          className="input num"
          inputMode="numeric"
          placeholder="数値"
          value={value}
          onChange={(e) => setValue(e.target.value.replace(/\D/g, ""))}
          aria-label="数値"
        />
        <input className="input" placeholder="原因（任意）" value={label} onChange={(e) => setLabel(e.target.value)} aria-label="原因" />
        <button className="btn btn-small" type="submit" disabled={value === ""}>
          適用
        </button>
      </form>
    </div>
  );
}
