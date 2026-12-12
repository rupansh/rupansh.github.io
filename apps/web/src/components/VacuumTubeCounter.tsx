import { createSignal, For, onCleanup, onMount } from "solid-js";
import { getCachedVisitorSnapshot, subscribeVisitors } from "../lib/worker-client.ts";

const DIGIT_SLOTS = 6;

function formatDigits(count: number | null): string[] {
  if (count === null) {
    return Array.from({ length: DIGIT_SLOTS }, () => "-");
  }
  return String(Math.max(0, Math.floor(count)))
    .padStart(DIGIT_SLOTS, "0")
    .slice(-DIGIT_SLOTS)
    .split("");
}

export function VacuumTubeCounter() {
  const cached = getCachedVisitorSnapshot();
  const [total, setTotal] = createSignal<number | null>(cached?.total ?? null);
  const [active, setActive] = createSignal<number>(cached?.active ?? 1);

  onMount(() => {
    const unsubscribe = subscribeVisitors((snap) => {
      setTotal(snap.total);
      setActive(snap.active);
    });
    onCleanup(unsubscribe);
  });

  return (
    <div
      class="vacuum-counter"
      title={`Total visitors: ${total() ?? "syncing"} | Online now: ${active()}`}
      aria-label={`Visitor count: ${total() ?? "loading"}`}
    >
      <span class="vacuum-counter__label">VISITORS</span>
      <div class="vacuum-counter__tubes" aria-hidden="true">
        <For each={formatDigits(total())}>
          {(digit) => <span class="vacuum-counter__tube">{digit}</span>}
        </For>
      </div>
    </div>
  );
}
