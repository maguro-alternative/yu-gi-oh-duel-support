import { useState, type ReactNode } from "react";
import {
  addCounter,
  computeStat,
  findCardAt,
  freeZones,
  kindForArea,
  moveCard,
  newId,
  originalStat,
  placeCard,
  updateCard,
  type DuelState,
  type FieldCard,
  type PlayerId,
  type StatKind,
  type StatModifier,
  type SummonOrigin,
  type Zone,
  type ZoneArea,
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

const AREA_LABELS: Record<ZoneArea, string> = {
  main: "メインモンスターゾーン",
  spellTrap: "魔法＆罠ゾーン",
  field: "フィールドゾーン",
  extra: "エクストラモンスターゾーン",
};

const SHORT_LABELS: Record<ZoneArea, string> = {
  main: "モンスター",
  spellTrap: "魔法＆罠",
  field: "フィールド",
  extra: "EX\nモンスター",
};

const MOD_TYPE_LABELS: Record<StatModifier["type"], string> = {
  add: "増減する",
  set: "〇〇にする",
  original: "元々の値を〇〇にする",
};

const COUNTER_PRESETS = ["魔力カウンター", "楔カウンター", "毒カウンター"];

/** 両端の魔法＆罠ゾーンはペンデュラムゾーンを兼ねる */
const isPendulum = (z: Zone) => z.area === "spellTrap" && (z.index === 0 || z.index === 4);

function zoneName(z: Zone): string {
  if (z.area === "extra") return `${AREA_LABELS.extra}（${z.index === 0 ? "左" : "右"}）`;
  if (z.area === "field") return AREA_LABELS.field;
  return `${AREA_LABELS[z.area]} ${z.index + 1}${isPendulum(z) ? "（ペンデュラム）" : ""}`;
}

interface Selection {
  owner: PlayerId;
  zone: Zone;
}

interface Props {
  state: DuelState;
  setState: (fn: (s: DuelState) => DuelState) => void;
}

export function FieldView({ state, setState }: Props) {
  const [selected, setSelected] = useState<Selection | null>(null);
  const selectedCard = selected ? findCardAt(state.field, selected.owner, selected.zone) : undefined;

  const isSelected = (owner: PlayerId, zone: Zone) =>
    !!selected &&
    selected.zone.area === zone.area &&
    selected.zone.index === zone.index &&
    (zone.area === "extra" || selected.owner === owner);

  const zone = (owner: PlayerId, area: ZoneArea, index: number) => {
    const z = { area, index };
    return (
      <ZoneCell
        key={`${owner}-${area}-${index}`}
        names={state.names}
        zone={z}
        owner={owner}
        card={findCardAt(state.field, owner, z)}
        selected={isSelected(owner, z)}
        onClick={() => setSelected({ owner, zone: z })}
      />
    );
  };

  // マットを横向きにして、ライフ画面と同じく P1 を左、P2 を右に置く。
  // P1 は右を向いて座るので自分の左が上、P2 は左を向いて座るので自分の左が下になる。
  type Cell =
    | { kind: "zone"; owner: PlayerId; area: ZoneArea; index: number }
    | { kind: "static"; owner: PlayerId; label: string }
    | { kind: "gap" };
  const st = (owner: PlayerId, label: string): Cell => ({ kind: "static", owner, label });
  const z = (owner: PlayerId, area: ZoneArea, index: number): Cell => ({ kind: "zone", owner, area, index });
  const gap: Cell = { kind: "gap" };
  const five = (owner: PlayerId, area: ZoneArea) => [0, 1, 2, 3, 4].map((i) => z(owner, area, owner === 0 ? i : 4 - i));

  // 左から: P1 後列 / P1 前列 / エクストラモンスターゾーン / P2 前列 / P2 後列
  const columns: Cell[][] = [
    [st(0, "エクストラデッキ"), ...five(0, "spellTrap"), st(0, "デッキ")],
    [z(0, "field", 0), ...five(0, "main"), st(0, "墓地")],
    [gap, gap, z(0, "extra", 0), gap, z(0, "extra", 1), gap, gap],
    [st(1, "墓地"), ...five(1, "main"), z(1, "field", 0)],
    [st(1, "デッキ"), ...five(1, "spellTrap"), st(1, "エクストラデッキ")],
  ];

  const render = (cell: Cell, key: string) => {
    if (cell.kind === "gap") return <div key={key} className="mat-gap" />;
    if (cell.kind === "static") return <StaticZone key={key} label={cell.label} owner={cell.owner} />;
    return zone(cell.owner, cell.area, cell.index);
  };

  return (
    <div className="field-layout">
      <div className="mat-wrap">
        <div className="mat-captions">
          <MatCaption state={state} player={0} />
          <MatCaption state={state} player={1} />
        </div>
        <div className="mat" role="grid" aria-label="フィールド">
          {columns[0]!.map((_, row) => columns.map((col, c) => render(col[row]!, `${c}-${row}`)))}
        </div>
      </div>

      <aside className="field-panel" aria-label="選択中のゾーン">
        {!selected && (
          <div className="panel-help">
            <h2>フィールド</h2>
            <p>
              ゾーンをクリックすると、カードを置いたり、置いたカードの攻守・カウンター・表示形式を記録できます。
            </p>
            <p>カード効果の自動処理はしないので、効果の内容に合わせて手で入力してください。</p>
            <ul className="legend">
              <li>
                <span className="legend-swatch def" />
                縦向き＝守備表示（マットが横向きなので攻撃表示は横長）
              </li>
              <li>
                <span className="legend-swatch down" />
                裏面＝裏側表示・セット
              </li>
              <li>
                <span className="legend-swatch pendulum" />
                両端の魔法＆罠ゾーンはペンデュラムゾーンを兼ねる
              </li>
            </ul>
          </div>
        )}
        {selected && !selectedCard && (
          <AddCardForm
            key={`${selected.owner}-${selected.zone.area}-${selected.zone.index}`}
            selection={selected}
            names={state.names}
            onCancel={() => setSelected(null)}
            onAdd={(card) => {
              setState((s) => placeCard(s, card));
              setSelected({ owner: card.owner, zone: card.zone });
            }}
          />
        )}
        {selectedCard && (
          <CardEditor
            key={selectedCard.id}
            card={selectedCard}
            state={state}
            onChange={(fn) => setState((s) => updateCard(s, selectedCard.id, fn))}
            onMove={(z) => {
              setState((s) => moveCard(s, selectedCard.id, z));
              setSelected({ owner: selectedCard.owner, zone: z });
            }}
            onRemove={() => {
              setState((s) => ({ ...s, field: s.field.filter((c) => c.id !== selectedCard.id) }));
              setSelected(null);
            }}
            onClose={() => setSelected(null)}
          />
        )}
      </aside>
    </div>
  );
}

function MatCaption({ state, player }: { state: DuelState; player: PlayerId }) {
  return (
    <div className={`mat-caption p${player + 1}`}>
      <span className="mat-caption-name">{state.names[player]}</span>
      <span className="mat-caption-lp">LP {state.lp[player].toLocaleString("ja-JP")}</span>
    </div>
  );
}

function StaticZone({ label, owner }: { label: string; owner: PlayerId }) {
  return (
    <div className={`zone zone-static owner-p${owner + 1}`} aria-label={`${label}`}>
      <span className="zone-label">{label}</span>
    </div>
  );
}

interface ZoneCellProps {
  names: [string, string];
  zone: Zone;
  owner: PlayerId;
  card: FieldCard | undefined;
  selected: boolean;
  onClick: () => void;
}

function ZoneCell({ names, zone, owner, card, selected, onClick }: ZoneCellProps) {
  const cls = [
    "zone",
    `zone-${zone.area}`,
    zone.area === "extra" ? "" : `owner-p${owner + 1}`,
    isPendulum(zone) ? "zone-pendulum" : "",
    selected ? "selected" : "",
    card ? "has-card" : "",
  ].join(" ");
  const label = SHORT_LABELS[zone.area];

  return (
    <button className={cls} onClick={onClick} aria-label={`${zone.area === "extra" ? "" : `${names[owner]}の`}${zoneName(zone)}${card ? `: ${card.name}` : "（空き）"}`} aria-pressed={selected}>
      {card ? <ZoneCard card={card} /> : <span className="zone-label">{isPendulum(zone) ? "魔法＆罠\nペンデュラム" : label}</span>}
    </button>
  );
}

function ZoneCard({ card }: { card: FieldCard }) {
  const counters = card.counters.reduce((s, c) => s + c.count, 0);
  const showStats = card.kind === "monster" && !card.faceDown;
  const cls = [
    "zcard",
    `kind-${card.kind}`,
    `owner-p${card.owner + 1}`,
    card.kind === "monster" && card.defense ? "def" : "",
    card.faceDown ? "down" : "",
  ].join(" ");

  return (
    <span className={cls}>
      <span className="zcard-frame" aria-hidden="true" />
      <span className="zcard-name">{card.name}</span>
      {card.faceDown && <span className="zcard-tag">{card.kind === "monster" ? "裏守備" : "セット"}</span>}
      {card.kind === "monster" && card.defense && !card.faceDown && <span className="zcard-tag">守備</span>}
      {showStats && (
        <span className="zcard-stats">
          <MiniStat card={card} stat="atk" />
          <MiniStat card={card} stat="def" />
        </span>
      )}
      {counters > 0 && (
        <span className="zcard-counter" title={card.counters.map((c) => `${c.name}×${c.count}`).join("、")}>
          {counters}
        </span>
      )}
      {card.modifiers.length > 0 && <span className="zcard-mod" title="攻守が変化している" />}
    </span>
  );
}

function MiniStat({ card, stat }: { card: FieldCard; stat: StatKind }) {
  const v = computeStat(card, stat);
  const base = stat === "atk" ? card.baseAtk : card.baseDef;
  return <span className={v > base ? "up" : v < base ? "down" : ""}>{v}</span>;
}

/* ---------- カードを置く ---------- */

interface AddProps {
  selection: Selection;
  names: [string, string];
  onAdd: (card: FieldCard) => void;
  onCancel: () => void;
}

function AddCardForm({ selection, names, onAdd, onCancel }: AddProps) {
  const kind = kindForArea(selection.zone.area);
  const [owner, setOwner] = useState<PlayerId>(selection.owner);
  const [name, setName] = useState("");
  const [atk, setAtk] = useState("");
  const [def, setDef] = useState("");
  const [origin, setOrigin] = useState<SummonOrigin>(selection.zone.area === "extra" ? "extra" : "");
  const [position, setPosition] = useState<Position>("attack");

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    onAdd({
      id: newId(),
      owner,
      kind,
      zone: selection.zone,
      ...positionToFlags(kind, position),
      name: name.trim() || (kind === "monster" ? "モンスター" : "魔法・罠"),
      baseAtk: Number(atk) || 0,
      baseDef: Number(def) || 0,
      modifiers: [],
      counters: [],
      origin: kind === "monster" ? origin : "",
      note: "",
    });
  };

  return (
    <form className="panel-form" onSubmit={submit}>
      <PanelHeader title="カードを置く" sub={`${selection.zone.area === "extra" ? "" : `${names[selection.owner]}の`}${zoneName(selection.zone)}`} onClose={onCancel} />

      {selection.zone.area === "extra" && (
        <Field label="誰のカード">
          <Seg
            value={owner}
            options={[
              [0, names[0]],
              [1, names[1]],
            ]}
            onChange={setOwner}
          />
        </Field>
      )}

      <Field label="カード名">
        <input className="input" placeholder="任意" value={name} onChange={(e) => setName(e.target.value)} autoFocus />
      </Field>

      <Field label="表示形式">
        <PositionSeg kind={kind} value={position} onChange={setPosition} />
      </Field>

      {kind === "monster" && (
        <>
          <div className="panel-row">
            <Field label="ATK">
              <NumInput value={atk} onChange={setAtk} />
            </Field>
            <Field label="DEF">
              <NumInput value={def} onChange={setDef} />
            </Field>
          </div>
          <Field label="召喚元">
            <OriginSelect value={origin} onChange={setOrigin} />
          </Field>
        </>
      )}

      <button className="btn btn-gold" type="submit">
        置く
      </button>
    </form>
  );
}

/* ---------- 置いたカードの編集 ---------- */

type Position = "attack" | "defense" | "faceDown";

function positionOf(card: FieldCard): Position {
  if (card.faceDown) return "faceDown";
  return card.kind === "monster" && card.defense ? "defense" : "attack";
}

function positionToFlags(kind: FieldCard["kind"], p: Position) {
  return {
    defense: kind === "monster" && p !== "attack",
    faceDown: p === "faceDown",
  };
}

interface EditorProps {
  card: FieldCard;
  state: DuelState;
  onChange: (fn: (c: FieldCard) => FieldCard) => void;
  onMove: (zone: Zone) => void;
  onRemove: () => void;
  onClose: () => void;
}

function CardEditor({ card, state, onChange, onMove, onRemove, onClose }: EditorProps) {
  const [confirming, setConfirming] = useState(false);
  const [counterName, setCounterName] = useState("");
  const moves = freeZones(state.field, card.owner, card.kind);

  return (
    <div className={`panel-form card-editor kind-${card.kind}`}>
      <PanelHeader
        title={card.name}
        sub={`${state.names[card.owner]}の${zoneName(card.zone)}`}
        onClose={onClose}
      />

      <Field label="カード名">
        <input className="input" value={card.name} onChange={(e) => onChange((c) => ({ ...c, name: e.target.value }))} />
      </Field>

      <Field label="表示形式">
        <PositionSeg
          kind={card.kind}
          value={positionOf(card)}
          onChange={(p) => onChange((c) => ({ ...c, ...positionToFlags(c.kind, p) }))}
        />
      </Field>

      {card.kind === "monster" && (
        <>
          <div className="stats">
            <Stat card={card} stat="atk" />
            <Stat card={card} stat="def" />
          </div>
          <div className="panel-row">
            <Field label="カード記載 ATK">
              <NumInput value={String(card.baseAtk)} onChange={(v) => onChange((c) => ({ ...c, baseAtk: Number(v) || 0 }))} />
            </Field>
            <Field label="DEF">
              <NumInput value={String(card.baseDef)} onChange={(v) => onChange((c) => ({ ...c, baseDef: Number(v) || 0 }))} />
            </Field>
          </div>
          <ModifierList card={card} onChange={onChange} />
          <Field label="召喚元">
            <OriginSelect value={card.origin} onChange={(o) => onChange((c) => ({ ...c, origin: o }))} />
          </Field>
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
          <input className="input" list="counter-presets" placeholder="カウンター名" value={counterName} onChange={(e) => setCounterName(e.target.value)} />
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

      <Field label="メモ">
        <textarea
          className="input card-note"
          placeholder="装備しているカード、効果の期限など"
          value={card.note}
          rows={2}
          onChange={(e) => onChange((c) => ({ ...c, note: e.target.value }))}
        />
      </Field>

      <div className="panel-row panel-footer">
        <select
          className="input"
          value=""
          aria-label="ほかのゾーンへ移動"
          disabled={moves.length === 0}
          onChange={(e) => {
            const z = moves[Number(e.target.value)];
            if (z) onMove(z);
          }}
        >
          <option value="">ほかのゾーンへ移動…</option>
          {moves.map((z, i) => (
            <option key={`${z.area}-${z.index}`} value={i}>
              {zoneName(z)}
            </option>
          ))}
        </select>
        <button className="btn btn-small btn-danger" onClick={() => setConfirming(true)}>
          フィールドから離す
        </button>
      </div>

      {confirming && (
        <ConfirmDialog
          title="フィールドから離す"
          message={`「${card.name}」をフィールドから取り除きます。記録した攻守の変化やカウンターも消えます。`}
          confirmLabel="取り除く"
          onCancel={() => setConfirming(false)}
          onConfirm={onRemove}
        />
      )}
    </div>
  );
}

/* ---------- 小さな部品 ---------- */

function PanelHeader({ title, sub, onClose }: { title: string; sub: string; onClose: () => void }) {
  return (
    <header className="panel-header">
      <div>
        <h2>{title}</h2>
        <p>{sub}</p>
      </div>
      <button type="button" className="btn btn-small" onClick={onClose} aria-label="閉じる">
        ×
      </button>
    </header>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="panel-field">
      <span className="panel-field-label">{label}</span>
      {children}
    </div>
  );
}

function Seg<T extends string | number>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: [T, string][];
  onChange: (v: T) => void;
}) {
  return (
    <span className="seg" role="radiogroup">
      {options.map(([v, label]) => (
        <button
          key={String(v)}
          type="button"
          role="radio"
          aria-checked={value === v}
          className={`seg-btn ${value === v ? "on" : ""}`}
          onClick={() => onChange(v)}
        >
          {label}
        </button>
      ))}
    </span>
  );
}

function PositionSeg({ kind, value, onChange }: { kind: FieldCard["kind"]; value: Position; onChange: (p: Position) => void }) {
  const options: [Position, string][] =
    kind === "monster"
      ? [
          ["attack", "攻撃表示"],
          ["defense", "表側守備"],
          ["faceDown", "裏側守備"],
        ]
      : [
          ["attack", "表側"],
          ["faceDown", "セット"],
        ];
  return <Seg value={value} options={options} onChange={onChange} />;
}

function NumInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return <input className="input num" inputMode="numeric" value={value} onChange={(e) => onChange(e.target.value.replace(/\D/g, ""))} />;
}

function OriginSelect({ value, onChange }: { value: SummonOrigin; onChange: (o: SummonOrigin) => void }) {
  return (
    <select className="input" value={value} onChange={(e) => onChange(e.target.value as SummonOrigin)}>
      {Object.entries(ORIGIN_LABELS).map(([k, v]) => (
        <option key={k} value={k}>
          {v}
        </option>
      ))}
    </select>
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

function ModifierList({ card, onChange }: { card: FieldCard; onChange: EditorProps["onChange"] }) {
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
        <input className="input num" inputMode="numeric" placeholder="数値" value={value} onChange={(e) => setValue(e.target.value.replace(/\D/g, ""))} aria-label="数値" />
        <input className="input" placeholder="原因（任意）" value={label} onChange={(e) => setLabel(e.target.value)} aria-label="原因" />
        <button className="btn btn-small" type="submit" disabled={value === ""}>
          適用
        </button>
      </form>
    </div>
  );
}
