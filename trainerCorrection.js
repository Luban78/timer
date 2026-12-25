// PLL/OLL: one correction state based on net physical turns rather than
// requiring inverse event tokens to match one-for-one (R2 vs R + R).
const opposite = {U:"D", D:"U", R:"L", L:"R", F:"B", B:"F"};

export function normalizeCorrectionMove(move) {
  return String(move || "").trim().replace(/^=/,"").replace(/’/g,"'").replace(/\s+/g,"");
}

function face(move) { return move.replace(/(?:2|')$/,""); }
function power(move) { return move.endsWith("2") ? 2 : move.endsWith("'") ? 3 : 1; }
function distance(pow) { return Math.min(pow, 4-pow); }

export function inverseCorrectionMove(move) {
  const value = normalizeCorrectionMove(move);
  if (!value) return "";
  return value.endsWith("2") ? value : value.endsWith("'") ? value.slice(0,-1) : value+"'";
}

// The stack is mutable and shared by each phase. Opposite outer turns commute;
// exact cubie identity (if available) also recognizes more complex restorations.
export function reduceCorrectionMove(stack, move, isIdentity = null) {
  const value = normalizeCorrectionMove(move);
  if (!value) return stack.length ? "undoing" : "corrected";
  const f = face(value);
  let i = stack.length - 1;
  while (i >= 0 && opposite[f] === face(stack[i])) i--;
  let reduced = false;
  if (i >= 0 && face(stack[i]) === f) {
    const before = power(stack[i]);
    const after = (before + power(value)) % 4;
    reduced = distance(after) < distance(before);
    if (!after) stack.splice(i, 1);
    else stack[i] = f + ["","","2","'"][after];
  } else {
    stack.push(value);
  }
  if (stack.length > 1 && isIdentity && isIdentity(stack)) stack.length = 0;
  if (!stack.length) return "corrected";
  return reduced ? "undoing" : "wrong";
}
