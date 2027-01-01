// WCA manual timing: one gesture = one action. No Bluetooth dependency.
export function installManualTimerInput({
  target, lifecycle = target, canStart, canStop, isStartAllowed,
  onStart, onStop, onHoldChange,
  holdMs = 1000, now = () => performance.now(),
  setTimer = setTimeout, clearTimer = clearTimeout
}) {
  let hold = null;
  let holdTimer = null;
  let ownedPointer = null;
  let ownedKey = null;
  let suppressClick = false;

  function consume(event) {
    event.preventDefault();
    event.stopImmediatePropagation();
  }

  function cancel() {
    if (holdTimer !== null) clearTimer(holdTimer);
    holdTimer = null;
    if (!hold) return;
    hold = null;
    onHoldChange("idle");
  }

  function arm(kind, id, event) {
    cancel();
    hold = {kind, id, at: now(), x: event.clientX, y: event.clientY};
    onHoldChange("holding");
    const currentHold = hold;
    holdTimer = setTimer(() => {
      holdTimer = null;
      if (hold !== currentHold) return;
      if (!isStartAllowed()) return cancel();
      onHoldChange("ready");
    }, holdMs);
  }

  function release(kind, id) {
    if (hold?.kind !== kind || hold.id !== id) return;
    const at = now();
    const ready = at - hold.at >= holdMs && isStartAllowed();
    cancel();
    if (ready) onStart(at);
  }

  function pointerDown(event) {
    if (event.isPrimary === false || event.button !== 0 || ownedPointer !== null) return;
    // A previous consumed pointer may not have generated a click at all.
    // Never swallow the next independent tap.
    suppressClick = false;
    const stop = canStop(event);
    if (!stop && (ownedKey !== null || !canStart(event))) return;
    consume(event);
    ownedPointer = event.pointerId;
    suppressClick = true;
    if (stop) {
      cancel();
      onStop(now());
    } else {
      arm("pointer", event.pointerId, event);
    }
  }

  function pointerMove(event) {
    if (hold?.kind !== "pointer" || hold.id !== event.pointerId) return;
    if (Math.hypot(event.clientX - hold.x, event.clientY - hold.y) > 24) cancel();
  }

  function pointerUp(event) {
    if (ownedPointer !== event.pointerId) return;
    consume(event);
    ownedPointer = null;
    release("pointer", event.pointerId);
  }

  function pointerCancel(event) {
    if (ownedPointer !== event.pointerId) return;
    ownedPointer = null;
    cancel();
  }

  function click(event) {
    // Prevent the stop tap from also opening a menu/detail or skipping the
    // newly generated scramble. Keyboard/programmatic clicks are not blocked.
    if (!suppressClick || event.detail === 0) return;
    suppressClick = false;
    consume(event);
  }

  function timerKey(event) {
    return event.code === "Space" || event.key === " " ? "Space" :
      event.key === "Enter" ? "Enter" : null;
  }

  function keyDown(event) {
    const key = timerKey(event);
    if (!key) return;
    if (ownedKey !== null) {
      if (ownedKey === key) consume(event);
      return;
    }
    if (event.repeat || ownedPointer !== null) return;
    const stop = canStop(event);
    if (!stop && !canStart(event)) return;
    consume(event);
    ownedKey = key;
    if (stop) {
      cancel();
      onStop(now());
    } else {
      arm("key", key, event);
    }
  }

  function keyUp(event) {
    const key = timerKey(event);
    if (!key || key !== ownedKey) return;
    consume(event);
    ownedKey = null;
    release("key", key);
  }

  function resetInput() {
    cancel();
    ownedPointer = null;
    ownedKey = null;
    suppressClick = false;
  }

  const capture = {capture: true, passive: false};
  target.addEventListener("pointerdown", pointerDown, capture);
  target.addEventListener("pointermove", pointerMove, capture);
  target.addEventListener("pointerup", pointerUp, capture);
  target.addEventListener("pointercancel", pointerCancel, capture);
  target.addEventListener("click", click, capture);
  target.addEventListener("contextmenu", event => {
    if (ownedPointer !== null) consume(event);
  }, capture);
  target.addEventListener("keydown", keyDown, capture);
  target.addEventListener("keyup", keyUp, capture);
  lifecycle.addEventListener("blur", resetInput);
  target.addEventListener("visibilitychange", resetInput);
  return {cancel};
}
