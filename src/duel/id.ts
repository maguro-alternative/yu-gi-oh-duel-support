// ID の生成は副作用なので、純粋関数だけを置く logic.ts から分けている。
// イベントハンドラなど副作用を起こしてよい場所でだけ呼ぶこと（setState の updater の中では呼ばない）。

/** 128 bit のランダムな ID。crypto.randomUUID と違い、http の LAN アクセス（非セキュアコンテキスト）でも動く */
export function newId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}
