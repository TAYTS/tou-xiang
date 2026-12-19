import { describe, expect, it } from 'vitest';
import { createBridge } from './bridge.svelte';
import { createUi } from './ui';
import type { FrameState, SimEvent } from '../sim/types';

function frame(sticks: 0 | 1 | 2 | 3, status: FrameState['player']['status'], distance = 0) {
  return {
    distance,
    routeLength: 1000,
    player: { sticks, status },
  } as unknown as FrameState;
}

function setup() {
  const { write } = createBridge();
  return { write, ui: createUi(write) };
}

describe('createUi', () => {
  it('starts a run with the HUD only', () => {
    const { ui, write } = setup();
    ui.startRun();
    expect(write.phase).toBe('run');
    expect(write.banner).toBeNull();
  });

  it('writes sticks and progress, and warns on the last stick of a live run', () => {
    const { ui, write } = setup();
    ui.startRun();
    ui.update(frame(1, 'invulnerable', 125));
    expect(write.sticks).toBe(1);
    expect(write.progress).toBe(125);
    expect(write.warning).toBe(true);
    ui.update(frame(1, 'fallen', 125));
    expect(write.warning).toBe(false);
  });

  it('shows a banner per banner event, each restarting the last', () => {
    const { ui, write } = setup();
    ui.startRun();
    ui.handle([{ type: 'banner', key: 'lion' }]);
    expect(write.banner).toEqual({ zh: '好事多磨', en: 'Good things take time' });
    ui.handle([{ type: 'banner', key: 'stall' }]);
    expect(write.bannerSeq).toBe(2);
    ui.showEnding();
    expect(write.banner).toBeNull();
    expect(write.phase).toBe('ending');
  });

  it('goes ending -> shake -> result, with a blessing for an arrival', () => {
    const { ui, write } = setup();
    ui.startRun();
    const draw: SimEvent = { type: 'fortune_draw', tier: 3, pick: 0 };
    ui.handle([draw]);
    ui.showEnding();
    ui.showShake();
    expect(write.phase).toBe('shake');
    ui.showResult('arrived');
    expect(write).toMatchObject({
      phase: 'result',
      tier: 3,
      blessing: { zh: '心想事成', en: 'May all your wishes come true' },
      heading: { zh: '头香!', en: "You're first!" },
      arrived: true,
    });
  });

  it('shows a fall with no heading and no blessing', () => {
    const { ui, write } = setup();
    ui.startRun();
    ui.handle([{ type: 'fortune_draw', tier: 0, pick: 0.5 }]);
    ui.showResult('fallen');
    expect(write).toMatchObject({ tier: 0, blessing: null, heading: null, arrived: false });
  });

  it('shows no result before a draw', () => {
    const { ui, write } = setup();
    ui.startRun();
    ui.showResult('arrived');
    expect(write.phase).toBe('run');
  });

  it('passes the pause and load state on', () => {
    const { ui, write } = setup();
    ui.setPaused(true);
    ui.setLoadState('ready');
    expect(write.paused).toBe(true);
    expect(write.load).toBe('ready');
  });
});
