// ロジックの単体テスト用。Void の Worker 実行環境は使わず Node で実行する。
import { defineConfig } from "vite";

export default defineConfig({
  test: {
    include: ["src/**/*.test.ts"],
    environment: "node",
  },
});
