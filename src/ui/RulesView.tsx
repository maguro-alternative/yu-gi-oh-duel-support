// 初心者向けの基本ルール早見表。詳細は公式サイトを案内する。

const OFFICIAL_URL = "https://www.yugioh-card.com/japan/howto/";

const PHASES: { name: string; items: string[] }[] = [
  {
    name: "ドローフェイズ",
    items: ["デッキから1枚ドローする（先攻の最初のターンはドローしない）"],
  },
  {
    name: "スタンバイフェイズ",
    items: ["「スタンバイフェイズに」と書かれた効果などを処理する"],
  },
  {
    name: "メインフェイズ1",
    items: [
      "モンスターの通常召喚・セット（1ターンに1回）",
      "反転召喚、特殊召喚",
      "モンスターの表示形式の変更（各モンスター1ターンに1回。そのターンに召喚・特殊召喚したモンスターは不可）",
      "魔法・罠カードの発動やセット",
    ],
  },
  {
    name: "バトルフェイズ",
    items: [
      "スタートステップ → バトルステップ → ダメージステップ → エンドステップの順に進む",
      "攻撃表示のモンスターで、1体につき1回攻撃できる",
      "先攻の最初のターンはバトルフェイズを行えない",
    ],
  },
  {
    name: "メインフェイズ2",
    items: ["メインフェイズ1と同じことができる（バトルフェイズを行った場合のみ）"],
  },
  {
    name: "エンドフェイズ",
    items: ["「エンドフェイズに」と書かれた効果を処理する", "手札が7枚以上なら、6枚になるように捨てる"],
  },
];

const CARD_TYPES: { group: string; tone: string; types: [string, string][] }[] = [
  {
    group: "モンスターカード（メインデッキ）",
    tone: "monster",
    types: [
      ["通常モンスター", "効果を持たないモンスター"],
      ["効果モンスター", "効果を持つモンスター"],
      ["儀式モンスター", "儀式魔法カードとリリースするモンスターで儀式召喚する"],
      ["ペンデュラムモンスター", "ペンデュラムゾーンに置いて、ペンデュラム召喚に使える"],
    ],
  },
  {
    group: "モンスターカード（エクストラデッキ）",
    tone: "extra",
    types: [
      ["融合モンスター", "決められた素材を「融合」などで融合して融合召喚する"],
      ["シンクロモンスター", "チューナーとチューナー以外のモンスターのレベル合計で特殊召喚する"],
      ["エクシーズモンスター", "同じレベルのモンスターを重ねて特殊召喚する。素材は効果に使う"],
      ["リンクモンスター", "リンクマーカーの数だけ素材を墓地へ送って特殊召喚する。守備力を持たない"],
    ],
  },
  {
    group: "魔法カード",
    tone: "spell",
    types: [
      ["通常魔法", "自分のメインフェイズに発動する"],
      ["速攻魔法", "相手のターンでも発動できる（手札から発動できるのは自分のターンのみ。セットしたターンは発動できない）"],
      ["永続魔法", "発動後もフィールドに残り、効果が続く"],
      ["装備魔法", "モンスター1体に装備して効果を与える"],
      ["フィールド魔法", "フィールドゾーンに置き、効果が続く"],
      ["儀式魔法", "儀式モンスターの儀式召喚に使う"],
    ],
  },
  {
    group: "罠カード",
    tone: "trap",
    types: [
      ["通常罠", "セットした次のターン以降に発動できる"],
      ["永続罠", "発動後もフィールドに残り、効果が続く"],
      ["カウンター罠", "他のカードの発動に対して発動することが多い。スペルスピード3"],
    ],
  },
];

export function RulesView() {
  return (
    <div className="rules">
      <p className="rules-intro">
        よく使う基本ルールの早見表です。詳しいルールや最新の裁定は{" "}
        <a href={OFFICIAL_URL} target="_blank" rel="noreferrer">
          公式サイトの「遊び方」
        </a>
        を確認してください。
      </p>

      <section className="rules-section">
        <h2>ターンの流れ</h2>
        <ol className="phases">
          {PHASES.map((p, i) => (
            <li key={p.name} className="phase">
              <span className="phase-no">{i + 1}</span>
              <div>
                <h3>{p.name}</h3>
                <ul>
                  {p.items.map((t) => (
                    <li key={t}>{t}</li>
                  ))}
                </ul>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="rules-section">
        <h2>カードの種類</h2>
        <div className="card-types">
          {CARD_TYPES.map((g) => (
            <div key={g.group} className={`card-type-group tone-${g.tone}`}>
              <h3>{g.group}</h3>
              <dl>
                {g.types.map(([name, desc]) => (
                  <div key={name}>
                    <dt>{name}</dt>
                    <dd>{desc}</dd>
                  </div>
                ))}
              </dl>
            </div>
          ))}
        </div>
      </section>

      <section className="rules-section">
        <h2>戦闘ダメージ</h2>
        <table className="rules-table">
          <thead>
            <tr>
              <th>攻撃されたモンスター</th>
              <th>結果</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>攻撃表示</td>
              <td>
                攻撃力が低い方が破壊され、そのコントローラーが差分のダメージを受ける。
                同じ攻撃力なら両方破壊され、ダメージはない
              </td>
            </tr>
            <tr>
              <td>守備表示</td>
              <td>
                攻撃力 &gt; 守備力：守備モンスターを破壊（ダメージなし）<br />
                攻撃力 &lt; 守備力：攻撃した側が差分のダメージを受ける（破壊なし）<br />
                同じ値：何も起きない
              </td>
            </tr>
            <tr>
              <td>モンスターがいない</td>
              <td>直接攻撃。攻撃力分のダメージを相手に与える</td>
            </tr>
          </tbody>
        </table>
      </section>

      <section className="rules-section">
        <h2>勝敗</h2>
        <ul className="rules-list">
          <li>相手のライフポイントを0にしたら勝ち</li>
          <li>ドローするときにデッキが0枚でドローできなければ負け</li>
          <li>特別な勝利条件を持つカードの効果を満たしたら勝ち</li>
          <li>両者のライフポイントが同時に0になったら引き分け</li>
        </ul>
      </section>
    </div>
  );
}
