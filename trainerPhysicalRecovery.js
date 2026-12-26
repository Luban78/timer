// Independent physical checkpoint for PLL/OLL outer-turn training.
// Never assumes a solved cube or advances an algorithm on a stale packet.
export function createTrainerPhysicalRecovery({apply, equals, quietMs = 180, confirmMs = 100}) {
  let live = null, checkpoint = null, candidate = null;
  let lastMoveAt = -Infinity, afterErrorMoves = 0, observedAway = false;
  function same(a, b) {
    try { return Boolean(a && b && equals(a, b)); } catch { return false; }
  }
  function resetAttempt() {
    checkpoint = null; candidate = null; afterErrorMoves = 0; observedAway = false;
  }
  function forget() {
    live = null; lastMoveAt = -Infinity; resetAttempt();
  }
  function recordMove(move, now) {
    const before = live;
    lastMoveAt = now;
    candidate = null;
    if (checkpoint) afterErrorMoves++;
    try {
      live = before && /^[URFDLB](?:2|')?$/.test(move) ? apply(before, move) : null;
    } catch { live = null; }
    return before;
  }
  function startCorrection(before) {
    checkpoint = before || null;
    candidate = null;
    afterErrorMoves = 0;
    observedAway = false;
  }
  function confirmed(pattern, now, kind) {
    if (!candidate || candidate.kind !== kind || !same(candidate.pattern, pattern)) {
      candidate = {pattern, at: now, kind};
      return false;
    }
    return now - candidate.at >= confirmMs;
  }
  function observe(pattern, now, {canAnchor = false, canRebase = false, canRecover = false} = {}) {
    if (!pattern || now - lastMoveAt < quietMs) return false;
    if (checkpoint && canRecover) {
      if (!same(pattern, checkpoint)) {
        observedAway = true;
        candidate = null;
        return false;
      }
      // A stale pre-error response alone is not evidence that a correction occurred.
      if (!observedAway && afterErrorMoves === 0) return false;
      if (!confirmed(pattern, now, "recover")) return false;
      live = pattern;
      resetAttempt();
      return true;
    }
    if (!canAnchor || (live && !canRebase && !same(pattern, live))) {
      candidate = null;
      return false;
    }
    if (confirmed(pattern, now, "anchor")) {
      live = pattern;
      candidate = null;
    }
    return false;
  }
  return {recordMove, observe, startCorrection, resetAttempt, forget};
}
