// Ultra-smooth input handler for Cosmic Hero Dash.
// - Instant swipe detection on touchmove/pointermove (14px threshold — zero lag!)
// - Instant tap zones: left third => LEFT, right third => RIGHT, center => JUMP / TAP
// - Full keyboard support: Arrows / WASD / Space (Ability) / Enter (Tap) / P or Esc (Pause) / R (Restart)

export const INPUT = {
  NONE: 0,
  LEFT: 1,
  RIGHT: 2,
  JUMP: 3,
  SLIDE: 4,
  ABILITY: 5,
  TAP: 6,
};

export function attachInput(
  canvas,
  onAction,
  getContext = () => ({ stunt: false, opening: false }),
  onMeta = () => {}
) {
  let startX = 0;
  let startY = 0;
  let active = false;
  let swipeFired = false;
  const SWIPE_THRESHOLD = 14;

  const fire = (action) => {
    onAction(action);
  };

  const onKeyDown = (e) => {
    if (e.repeat) return;
    switch (e.code) {
      case "ArrowLeft":
      case "KeyA":
        e.preventDefault();
        fire(INPUT.LEFT);
        break;
      case "ArrowRight":
      case "KeyD":
        e.preventDefault();
        fire(INPUT.RIGHT);
        break;
      case "ArrowUp":
      case "KeyW":
        e.preventDefault();
        fire(INPUT.JUMP);
        break;
      case "ArrowDown":
      case "KeyS":
        e.preventDefault();
        fire(INPUT.SLIDE);
        break;
      case "Space":
        e.preventDefault();
        fire(INPUT.ABILITY);
        break;
      case "Enter":
        fire(INPUT.TAP);
        break;
      case "KeyP":
      case "Escape":
        onMeta("pause");
        break;
      case "KeyR":
        onMeta("restart");
        break;
    }
  };

  const handleStart = (x, y) => {
    startX = x;
    startY = y;
    active = true;
    swipeFired = false;
  };

  const handleMove = (x, y) => {
    if (!active || swipeFired) return;
    const dx = x - startX;
    const dy = y - startY;
    const adx = Math.abs(dx);
    const ady = Math.abs(dy);
    if (Math.max(adx, ady) >= SWIPE_THRESHOLD) {
      swipeFired = true;
      if (adx > ady) {
        fire(dx < 0 ? INPUT.LEFT : INPUT.RIGHT);
      } else {
        fire(dy < 0 ? INPUT.JUMP : INPUT.SLIDE);
      }
      // Reset origin so continuous swipes (e.g. left then immediately right) work smoothly!
      startX = x;
      startY = y;
      swipeFired = false;
    }
  };

  const handleEnd = (x, moved) => {
    if (!active) return;
    active = false;
    if (moved) return;

    const rect = canvas.getBoundingClientRect();
    const relX = (x - rect.left) / Math.max(1, rect.width);
    const ctx = getContext();

    if (ctx.stunt || ctx.opening) {
      fire(INPUT.TAP);
      return;
    }
    if (relX < 0.36) {
      fire(INPUT.LEFT);
    } else if (relX > 0.64) {
      fire(INPUT.RIGHT);
    } else {
      fire(INPUT.JUMP);
    }
  };

  let movedSinceDown = false;

  const onTouchStart = (e) => {
    if (e.touches.length === 0) return;
    movedSinceDown = false;
    const t = e.touches[0];
    handleStart(t.clientX, t.clientY);
  };
  const onTouchMove = (e) => {
    if (e.touches.length === 0) return;
    const t = e.touches[0];
    if (Math.hypot(t.clientX - startX, t.clientY - startY) >= SWIPE_THRESHOLD) movedSinceDown = true;
    handleMove(t.clientX, t.clientY);
  };
  const onTouchEnd = (e) => {
    if (e.changedTouches.length === 0) return;
    handleEnd(e.changedTouches[0].clientX, movedSinceDown);
  };

  const onPointerDown = (e) => {
    if (e.pointerType === "touch") return;
    movedSinceDown = false;
    handleStart(e.clientX, e.clientY);
  };
  const onPointerMove = (e) => {
    if (e.pointerType === "touch") return;
    if (active && Math.hypot(e.clientX - startX, e.clientY - startY) >= SWIPE_THRESHOLD) movedSinceDown = true;
    handleMove(e.clientX, e.clientY);
  };
  const onPointerUp = (e) => {
    if (e.pointerType === "touch") return;
    handleEnd(e.clientX, movedSinceDown);
  };

  window.addEventListener("keydown", onKeyDown, { passive: false });
  canvas.addEventListener("touchstart", onTouchStart, { passive: true });
  canvas.addEventListener("touchmove", onTouchMove, { passive: true });
  canvas.addEventListener("touchend", onTouchEnd, { passive: true });
  canvas.addEventListener("pointerdown", onPointerDown);
  canvas.addEventListener("pointermove", onPointerMove);
  canvas.addEventListener("pointerup", onPointerUp);

  return () => {
    window.removeEventListener("keydown", onKeyDown);
    canvas.removeEventListener("touchstart", onTouchStart);
    canvas.removeEventListener("touchmove", onTouchMove);
    canvas.removeEventListener("touchend", onTouchEnd);
    canvas.removeEventListener("pointerdown", onPointerDown);
    canvas.removeEventListener("pointermove", onPointerMove);
    canvas.removeEventListener("pointerup", onPointerUp);
  };
}
