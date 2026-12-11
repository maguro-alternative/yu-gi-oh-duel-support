import { useEffect, useState } from "react";
import type { DuelState } from "../duel/logic";
import { loadState, saveState } from "../duel/storage";

/** localStorage と同期するデュエル状態 */
export function useDuel() {
  const [state, setState] = useState<DuelState>(() =>
    loadState(typeof window === "undefined" ? undefined : window.localStorage),
  );

  useEffect(() => {
    saveState(window.localStorage, state);
  }, [state]);

  return [state, setState] as const;
}

/** 数値が変わったとき、表示を一定時間かけて目標値まで動かす */
export function useAnimatedNumber(target: number, duration = 600): number {
  const [shown, setShown] = useState(target);

  useEffect(() => {
    const from = shown;
    if (from === target) return;
    const start = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - (1 - t) ** 3;
      setShown(Math.round(from + (target - from) * eased));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // shown を依存に入れるとアニメーションが毎フレーム再始動するため target のみ
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target, duration]);

  return shown;
}
