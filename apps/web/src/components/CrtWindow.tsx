import type { JSX } from "solid-js";
import { createSignal, Show } from "solid-js";

let nextWindowZ = 20;

export interface CrtWindowProps {
  title: string;
  badge?: JSX.Element;
  defaultCollapsed?: boolean;
  bodyClass?: string;
  children: JSX.Element;
}

/**
 * 1995 NERV / SGI-style movable & collapsable CRT instrument window.
 * Drag the titlebar to reposition anywhere within the viewport; click the
 * hardware shade button (or double-click the titlebar) to collapse/expand.
 */
export function CrtWindow(props: CrtWindowProps) {
  const [collapsed, setCollapsed] = createSignal(Boolean(props.defaultCollapsed));
  const [offset, setOffset] = createSignal({ x: 0, y: 0 });
  const [dragging, setDragging] = createSignal(false);
  const [zIndex, setZIndex] = createSignal(15);

  let winRef: HTMLDivElement | undefined;
  let dragStartX = 0;
  let dragStartY = 0;
  let originX = 0;
  let originY = 0;
  let minX = -Infinity;
  let maxX = Infinity;
  let minY = -Infinity;
  let maxY = Infinity;

  const bringToFront = () => {
    nextWindowZ += 1;
    setZIndex(nextWindowZ);
  };

  const toggleCollapse = (e: MouseEvent) => {
    e.stopPropagation();
    bringToFront();
    setCollapsed((c) => !c);
  };

  const onBarPointerDown = (e: PointerEvent) => {
    // Ignore clicks on the collapse button itself
    if ((e.target as HTMLElement | null)?.closest("button")) {
      return;
    }
    e.stopPropagation();
    bringToFront();

    const el = winRef;
    const target = e.currentTarget as HTMLElement;
    // The stacked layout turns dragging off in CSS (the bar scrolls the page there); follow it.
    if (!el || getComputedStyle(target).touchAction !== "none") return;

    const cur = offset();
    const rect = el.getBoundingClientRect();
    // Natural (untranslated) viewport coordinates of this window
    const baseLeft = rect.left - cur.x;
    const baseTop = rect.top - cur.y;
    const pad = 8;

    minX = pad - baseLeft;
    maxX = window.innerWidth - pad - rect.width - baseLeft;
    // Stay below the pinned top HUD
    const hudBottom = document.querySelector(".hud-header")?.getBoundingClientRect().bottom ?? 0;
    minY = Math.max(pad, hudBottom) - baseTop;
    maxY = window.innerHeight - pad - Math.min(rect.height, 44) - baseTop;

    dragStartX = e.clientX;
    dragStartY = e.clientY;
    originX = cur.x;
    originY = cur.y;
    setDragging(true);
    target.setPointerCapture(e.pointerId);
  };

  const onBarPointerMove = (e: PointerEvent) => {
    if (!dragging()) return;
    e.stopPropagation();
    const nx = Math.max(minX, Math.min(maxX, originX + (e.clientX - dragStartX)));
    const ny = Math.max(minY, Math.min(maxY, originY + (e.clientY - dragStartY)));
    setOffset({ x: Math.round(nx), y: Math.round(ny) });
  };

  const onBarPointerUp = (e: PointerEvent) => {
    if (!dragging()) return;
    e.stopPropagation();
    setDragging(false);
    const target = e.currentTarget as HTMLElement;
    if (target.hasPointerCapture(e.pointerId)) {
      target.releasePointerCapture(e.pointerId);
    }
  };

  return (
    <div
      ref={winRef}
      class="crt-module crt-win"
      classList={{
        "crt-win--dragging": dragging(),
        "crt-win--collapsed": collapsed(),
      }}
      style={{
        transform: `translate3d(${offset().x}px, ${offset().y}px, 0)`,
        "z-index": zIndex(),
      }}
      onPointerDown={(e) => {
        e.stopPropagation();
        bringToFront();
      }}
      onPointerUp={(e) => e.stopPropagation()}
    >
      <div
        class="crt-module__bar crt-win__bar"
        onPointerDown={onBarPointerDown}
        onPointerMove={onBarPointerMove}
        onPointerUp={onBarPointerUp}
        onPointerCancel={onBarPointerUp}
        onDblClick={toggleCollapse}
      >
        <span class="crt-win__title">
          <span class="crt-win__grip" aria-hidden="true">
            :::
          </span>
          {props.title}
        </span>

        <span class="crt-win__controls">
          <Show when={props.badge}>{props.badge}</Show>
          <button
            type="button"
            class="crt-win__btn"
            aria-expanded={!collapsed()}
            aria-label={collapsed() ? `Expand ${props.title}` : `Collapse ${props.title}`}
            title={collapsed() ? "Expand window" : "Collapse window"}
            onClick={toggleCollapse}
          >
            {collapsed() ? "+" : "–"}
          </button>
        </span>
      </div>

      <Show when={!collapsed()}>
        <div class={props.bodyClass ? `crt-win__body ${props.bodyClass}` : "crt-win__body"}>
          {props.children}
        </div>
      </Show>
    </div>
  );
}
