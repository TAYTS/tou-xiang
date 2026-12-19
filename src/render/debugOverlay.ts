// A small readout of FPS, draw calls and triangles, only when the page address has `?debug`.
// The numbers are for the whole frame (shadows, scene and bloom); "scene" is up to the end of
// the scene pass, before the bloom's full-screen passes. "worst" is the highest seen so far.

import { Pass } from 'three/addons/postprocessing/Pass.js';
import type { WebGLRenderer } from 'three';

export interface DebugOverlay {
  /** Add to the composer right after the scene pass. */
  readonly scenePass: Pass;
  /** Call before the frame is rendered. */
  begin(): void;
  /** Call after the frame is rendered; `dt` is the frame time in seconds. */
  end(dt: number): void;
}

class SnapshotPass extends Pass {
  calls = 0;
  triangles = 0;
  constructor(private readonly renderer: WebGLRenderer) {
    super();
    this.needsSwap = false;
  }
  override render(): void {
    this.calls = this.renderer.info.render.calls;
    this.triangles = this.renderer.info.render.triangles;
  }
}

export function createDebugOverlay(renderer: WebGLRenderer): DebugOverlay | null {
  if (!new URLSearchParams(location.search).has('debug')) return null;
  const element = document.createElement('pre');
  element.className = 'debug-overlay';
  document.body.append(element);
  // The composer renders several times a frame: count them all, and clear once per frame.
  renderer.info.autoReset = false;
  const pass = new SnapshotPass(renderer);
  let fps = 60;
  let worstCalls = 0;
  let worstTriangles = 0;
  let worstSceneCalls = 0;
  let worstSceneTriangles = 0;
  let shown = 0;
  return {
    scenePass: pass,
    begin() {
      renderer.info.reset();
    },
    end(dt) {
      const { calls, triangles } = renderer.info.render;
      worstCalls = Math.max(worstCalls, calls);
      worstTriangles = Math.max(worstTriangles, triangles);
      worstSceneCalls = Math.max(worstSceneCalls, pass.calls);
      worstSceneTriangles = Math.max(worstSceneTriangles, pass.triangles);
      if (dt > 0) fps += (1 / dt - fps) * 0.1;
      shown += dt;
      if (shown < 0.25) return;
      shown = 0;
      element.textContent =
        `${fps.toFixed(0)} fps\n` +
        `calls ${calls} (scene ${pass.calls})  worst ${worstCalls} (${worstSceneCalls})\n` +
        `tris ${triangles} (scene ${pass.triangles})  worst ${worstTriangles} (${worstSceneTriangles})`;
    },
  };
}
