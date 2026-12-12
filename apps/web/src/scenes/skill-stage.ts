import { Application, Graphics } from "pixi.js";

export interface SkillStageHandle {
  setActiveSkill: (animationId: string | undefined) => void;
  dispose: () => void;
}

/**
 * Lazy-loaded PixiJS v8 2D stage for per-language animations.
 * Provides an interactive retro telemetry grid scaffold where individual
 * language scenes (Python slither, Kotlin munch, C++ factory, Rust supercar, etc.)
 * will be iteratively mounted.
 */
export async function mountSkillStage(container: HTMLElement): Promise<SkillStageHandle> {
  const app = new Application();
  await app.init({
    resizeTo: container,
    backgroundAlpha: 0,
    antialias: true,
    resolution: Math.min(window.devicePixelRatio || 1, 2),
    autoDensity: true,
  });

  container.innerHTML = "";
  container.appendChild(app.canvas);

  const layer = new Graphics();
  app.stage.addChild(layer);

  let activeId = "python-slither";
  let elapsed = 0;

  const palette: Record<string, number> = {
    "python-slither": 0x3776ab,
    "kotlin-munch": 0x7f52ff,
    "cpp-factory": 0xff6a00,
    "rust-supercar": 0xb7410e,
    "nim-crown": 0xffe953,
    "jsts-glyph": 0x3178c6,
    "zig-bolt": 0xf7a41d,
    "go-gopher": 0x00add8,
  };

  app.ticker.add((ticker) => {
    elapsed += ticker.deltaTime * 0.05;
    const w = app.screen.width;
    const h = app.screen.height;
    const accent = palette[activeId] ?? 0x39ff14;

    layer.clear();

    // Retro oscilloscope wave placeholder keyed to active language color
    layer.moveTo(0, h / 2);
    for (let x = 0; x <= w; x += 12) {
      const y = h / 2 + Math.sin(x * 0.03 + elapsed * 2.2) * (h * 0.24);
      layer.lineTo(x, y);
    }
    layer.stroke({ width: 2.5, color: accent, alpha: 0.9 });

    // Target reticle
    const cx = w * 0.5 + Math.cos(elapsed) * (w * 0.22);
    const cy = h * 0.5 + Math.sin(elapsed * 1.4) * (h * 0.18);
    layer.rect(cx - 10, cy - 10, 20, 20);
    layer.stroke({ width: 1.5, color: 0x39ff14, alpha: 0.85 });
  });

  return {
    setActiveSkill: (animationId) => {
      activeId = animationId ?? "default";
    },
    dispose: () => {
      app.destroy(true);
    },
  };
}
