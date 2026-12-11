import { defineHead } from "void";

// 状態は端末の localStorage にしかないため、サーバーレンダリングはせずブラウザで描画する
export const ssr = false;

export const head = defineHead(() => ({
  title: "遊戯王デュエルサポート",
}));
