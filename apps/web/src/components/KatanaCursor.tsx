import { createSignal, onCleanup, onMount, Show } from "solid-js";

/**
 * Animated 2D tech-katana cursor scaffold.
 * Clicking briefly slashes open a glowing wire-circuit tear under the blade.
 * Automatically disabled on touch/coarse pointers and prefers-reduced-motion.
 */
export function KatanaCursor() {
  const [enabled, setEnabled] = createSignal(false);
  const [slashing, setSlashing] = createSignal(false);
  let cursorEl: HTMLDivElement | undefined;

  onMount(() => {
    const finePointer = window.matchMedia("(pointer: fine)").matches;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!finePointer || reducedMotion) {
      return;
    }

    setEnabled(true);

    let rafId = 0;
    let targetX = -100;
    let targetY = -100;

    const flush = () => {
      rafId = 0;
      if (cursorEl) {
        cursorEl.style.transform = `translate3d(${targetX}px, ${targetY}px, 0)`;
      }
    };

    const onMove = (e: PointerEvent) => {
      targetX = e.clientX;
      targetY = e.clientY;
      if (!rafId) {
        rafId = window.requestAnimationFrame(flush);
      }
    };

    const onDown = (e: PointerEvent) => {
      setSlashing(true);
      window.setTimeout(() => setSlashing(false), 140);

      const tear = document.createElement("div");
      tear.className = "wire-slash";
      const angle = (Math.random() * 40 - 20).toFixed(1);
      tear.style.left = `${e.clientX - 60}px`;
      tear.style.top = `${e.clientY - 11}px`;
      tear.style.transform = `rotate(${angle}deg)`;
      document.body.appendChild(tear);
      window.setTimeout(() => tear.remove(), 580);
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerdown", onDown, { passive: true });

    onCleanup(() => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onDown);
    });
  });

  return (
    <Show when={enabled()}>
      <div
        ref={cursorEl}
        class="katana-cursor"
        classList={{ "katana-cursor--slashing": slashing() }}
        aria-hidden="true"
      >
        <svg class="katana-cursor__blade" viewBox="0 0 36 36" fill="none">
          <path d="M3 3L23 19L19 23L3 3Z" fill="#39ff14" stroke="#f2ece1" stroke-width="1.2" />
          <path d="M21 21L26 26" stroke="#ff6a00" stroke-width="2.5" />
          <path d="M24 24L33 33" stroke="#6b2cf5" stroke-width="3.2" stroke-linecap="square" />
        </svg>
      </div>
    </Show>
  );
}
