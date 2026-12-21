// Keys and swipes -> 'left' | 'right' | 'tap' (pointer) | 'confirm' (Enter or space) | 'mute' (M).

export type InputAction = 'left' | 'right' | 'tap' | 'confirm' | 'mute';

const SWIPE_PX = 24;

export function attachInput(onAction: (action: InputAction) => void): void {
  // One active touch at a time. A newer touch takes over, so fast alternating thumbs work.
  let pointerId = -1;
  let startX = 0;
  let startY = 0;
  let swiped = false;

  // Fires as soon as the finger has moved far enough sideways, without waiting for release.
  function checkSwipe(e: PointerEvent): void {
    if (swiped) return;
    const dx = e.clientX - startX;
    if (Math.abs(dx) < SWIPE_PX || Math.abs(dx) < Math.abs(e.clientY - startY)) return;
    swiped = true;
    onAction(dx < 0 ? 'left' : 'right');
  }

  window.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    pointerId = e.pointerId;
    startX = e.clientX;
    startY = e.clientY;
    swiped = false;
  });

  window.addEventListener('pointermove', (e) => {
    if (e.pointerId === pointerId) checkSwipe(e);
  });

  window.addEventListener('pointerup', (e) => {
    if (e.pointerId !== pointerId) return;
    checkSwipe(e); // a quick flick may end before any pointermove arrives
    pointerId = -1;
    const still =
      Math.abs(e.clientX - startX) < SWIPE_PX && Math.abs(e.clientY - startY) < SWIPE_PX;
    if (!swiped && still) onAction('tap');
  });

  window.addEventListener('pointercancel', (e) => {
    if (e.pointerId === pointerId) pointerId = -1;
  });

  window.addEventListener('keydown', (e) => {
    if (e.repeat || e.altKey || e.ctrlKey || e.metaKey) return;
    let action: InputAction;
    if (e.key === 'ArrowLeft') action = 'left';
    else if (e.key === 'ArrowRight') action = 'right';
    else if (e.key === 'Enter' || e.key === ' ') action = 'confirm';
    else if (e.key === 'm' || e.key === 'M') action = 'mute';
    else return;
    e.preventDefault();
    onAction(action);
  });
}
