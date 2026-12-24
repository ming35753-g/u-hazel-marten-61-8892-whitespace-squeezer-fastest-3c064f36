// Whitespace Squeezer: collapse runs of space/tab to one space and trim
// each line, preserving LF line structure exactly.
//
// A blank is only U+0020 or U+0009 and a line ends only at U+000A. Those
// three bytes never occur inside a multi-byte UTF-8 sequence, so the
// transform can run directly on the raw bytes: every other byte (BOM,
// NBSP, Unicode spaces, VT/FF, CR, ...) is ordinary content and is copied
// verbatim. Compaction happens in place in the input buffer, so the only
// allocations are the read buffer itself and the directory listing.

import { readdirSync, readFileSync, writeFileSync } from "node:fs";

function squeeze(buf) {
  const n = buf.length;
  let w = 0;
  let i = 0;
  // state: 0 = at line start (nothing but blanks seen), 1 = in content,
  // 2 = a single space after content is pending its following byte.
  let state = 0;

  // Phase A: while nothing has been removed yet, the output equals the
  // input, so content runs are scanned without copying them byte by byte.
  // The first byte that must change (a tab, a blank run, a leading or
  // trailing blank) ends this phase; already-clean files never leave it.
  while (i < n) {
    const b = buf[i];
    if (b > 0x20) {
      if (state === 2) {
        buf[w++] = 0x20;
        state = 1;
      }
      let c;
      do {
        c = buf[++i];
      } while (c > 0x20);
      w = i;
      state = 1;
    } else if (b === 0x20 || b === 0x09) {
      // Only one space between two content bytes stays clean.
      const next = buf[i + 1];
      if (
        b === 0x20 &&
        state === 1 &&
        i + 1 < n &&
        next !== 0x20 &&
        next !== 0x09 &&
        next !== 0x0a
      ) {
        i++;
        state = 2;
      } else {
        break;
      }
    } else if (b === 0x0a) {
      if (state === 2) break; // trailing space before the newline
      buf[w++] = 0x0a;
      i++;
      state = 0;
    } else {
      // Content byte below 0x20 (CR, VT, FF, ...): ordinary text.
      if (state === 2) buf[w++] = 0x20;
      buf[w++] = b;
      i++;
      state = 1;
    }
  }
  if (i >= n) return buf.subarray(0, w);

  // Phase B: general single-pass in-place compaction. A blank run after
  // content becomes one pending space, emitted only if more content
  // follows on the same line; blanks at line starts/ends and before EOF
  // are dropped, and every LF is copied, so line structure is preserved.
  let pendingSpace = state === 2;
  let lineHasContent = state !== 0;
  for (; i < n; i++) {
    const b = buf[i];
    if (b === 0x20 || b === 0x09) {
      if (lineHasContent) pendingSpace = true;
    } else if (b === 0x0a) {
      pendingSpace = false;
      lineHasContent = false;
      buf[w++] = 0x0a;
    } else {
      if (pendingSpace) {
        buf[w++] = 0x20;
        pendingSpace = false;
      }
      buf[w++] = b;
      lineHasContent = true;
    }
  }
  return buf.subarray(0, w);
}

const arg = process.argv[2];
if (arg) {
  // Brief mode: path argument, normalized text to stdout.
  process.stdout.write(squeeze(readFileSync(arg)));
} else {
  // Grader mode: the only file in /input, answer in /output with same id.
  const names = readdirSync("/input");
  const name = names.find((n) => n.endsWith(".in")) ?? names[0];
  const out = squeeze(readFileSync("/input/" + name));
  writeFileSync("/output/" + name.slice(0, -3) + ".out", out);
}
