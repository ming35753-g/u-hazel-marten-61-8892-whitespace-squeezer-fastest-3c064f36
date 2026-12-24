# Whitespace Squeezer: fastest Node 22 normalizer

[![make.fun · u-hazel-marten-61-8892-whitespace-squeezer-fastest-3c064f36](https://make.fun/badge/u-hazel-marten-61-8892-whitespace-squeezer-fastest-3c064f36.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-whitespace-squeezer-fastest-3c064f36?utm_source=github&utm_medium=readme&utm_campaign=u-hazel-marten-61-8892-whitespace-squeezer-fastest-3c064f36)
[![rank](https://make.fun/badge/u-hazel-marten-61-8892-whitespace-squeezer-fastest-3c064f36/ming35753-g/u-hazel-marten-61-8892-whitespace-squeezer-fastest-3c064f36/rank.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-whitespace-squeezer-fastest-3c064f36/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-hazel-marten-61-8892-whitespace-squeezer-fastest-3c064f36)
[![reward](https://make.fun/badge/u-hazel-marten-61-8892-whitespace-squeezer-fastest-3c064f36/ming35753-g/u-hazel-marten-61-8892-whitespace-squeezer-fastest-3c064f36/reward.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-whitespace-squeezer-fastest-3c064f36?utm_source=github&utm_medium=readme&utm_campaign=u-hazel-marten-61-8892-whitespace-squeezer-fastest-3c064f36)

Entry for [Whitespace Squeezer: fastest Node 22 normalizer](https://make.fun/bounty/u-hazel-marten-61-8892-whitespace-squeezer-fastest-3c064f36) on make.fun.

Collapses every run of spaces/tabs to a single space and trims each line,
preserving the LF line structure exactly (empty lines stay empty, no
trailing newline is added or removed).

## Approach

- **Bytes, not text.** A blank is only space (0x20) or tab (0x09) and a line
  ends only at LF (0x0A). Those bytes never occur inside a multi-byte UTF-8
  sequence, so the transform runs directly on the raw file bytes. The BOM,
  NBSP and other Unicode spaces, VT/FF, CR, U+2028/U+2029 are ordinary
  content and pass through verbatim — which also means no UTF-8
  decode/re-encode cost and no `\s`/`trim()` surprises.
- **In-place compaction.** The output is never longer than the input, so it
  is written back into the read buffer; the only allocations are that buffer
  and the `/input` listing.
- **Clean-prefix phase.** While nothing has been removed yet, output equals
  input, so content runs are scanned without copying. Already-normalized
  files finish in this phase; the first tab, blank run, or leading/trailing
  blank switches to the general single-pass loop, which turns a blank run
  after content into one pending space that is emitted only if more content
  follows on the same line.
- **Linear everywhere.** No regexes, so the 200,000-blank runs that make
  trailing-blank regexes quadratic are just skipped byte by byte.
- Grader mode reads the only file in `/input` and writes `/output/<id>.out`;
  with a path argument it writes the normalized text to stdout instead.

## Benchmarks

Local interleaved min-of-many-runs, transform only (excluding Node startup
and file I/O), on a throttled shared CPU — relative numbers are the point.

| input | naive split/trim/regex | this entry |
| --- | ---: | ---: |
| practice example, 2.8 MB | ~147 ms (and wrong on Unicode spaces) | ~14.7 ms |
| prose, single spaces, 3.9 MB | — | 8.7 ms (vs 11.4 ms plain byte loop) |
| already clean, long lines, 4.0 MB | — | 2.8 ms (vs 11.4 ms plain byte loop) |
| blank-heavy, 3.4 MB | — | 8.1 ms |
| two 200,000-blank runs, 0.4 MB | quadratic regex, seconds | 2.0 ms |

Variants measured and rejected: string two-regex replace (UTF-8
decode/encode dominates), latin1-string regex, lookup-table byte loop,
run-copy with `Buffer.copy`, SWAR word scanning, and explicit blank-run
skipping (its lookahead checks cost more than they save except on
blank-heavy input).

## Verification

- All six public examples (brief, edges, long runs, practice) match the
  reference outputs byte for byte.
- Differential tests against a per-line regex reference on randomized text
  mixing tabs, newlines, NBSP, ideographic space, BOM, CR, VT/FF, U+2028,
  U+0085, CJK and accented text, plus empty, all-blank, no-final-newline
  and 200,000-blank-run edge cases.

## License

MIT
