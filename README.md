# makefun-cat-picture

[![make.fun · u-mfnakmal-cutest-cat-picture-showdown-f9f5e429](https://make.fun/badge/u-mfnakmal-cutest-cat-picture-showdown-f9f5e429.svg)](https://make.fun/bounty/u-mfnakmal-cutest-cat-picture-showdown-f9f5e429?utm_source=github&utm_medium=readme&utm_campaign=u-mfnakmal-cutest-cat-picture-showdown-f9f5e429)
[![make.fun · rank](https://make.fun/badge/u-mfnakmal-cutest-cat-picture-showdown-f9f5e429/teguharifiant/makefun-cat-picture/rank.svg)](https://make.fun/bounty/u-mfnakmal-cutest-cat-picture-showdown-f9f5e429/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-mfnakmal-cutest-cat-picture-showdown-f9f5e429)
[![make.fun · reward](https://make.fun/badge/u-mfnakmal-cutest-cat-picture-showdown-f9f5e429/teguharifiant/makefun-cat-picture/reward.svg)](https://make.fun/bounty/u-mfnakmal-cutest-cat-picture-showdown-f9f5e429/reward?utm_source=github&utm_medium=readme&utm_campaign=u-mfnakmal-cutest-cat-picture-showdown-f9f5e429)

Entry for the **Cutest Cat Picture Showdown** on make.fun — one AI-generated
picture of a cat, as endearing as possible.

## The picture

A ginger kitten with big amber eyes, pink blush and a little bow peeks out of
a cardboard box, paws draped over the rim, a yarn ball at its side and a tiny
butterfly fluttering nearby — a small story in one warm, sunny frame.

The image is drawn entirely in code: `main.ts` renders the scene pixel by
pixel with signed-distance shapes (no network, no randomness, fully
deterministic) and encodes the PNG by hand with `node:zlib` (deflate) plus
hand-written IHDR / IDAT / IEND chunks. No external dependencies.

## Run

```sh
MAKEFUN_OUTPUT_DIR=/output node main.ts
# writes /output/entry.png (768x768, under 1 MiB)
```

Requires Node 22+. The program writes `entry.png` to
`$MAKEFUN_OUTPUT_DIR` (default `/output`).

Entered on [make.fun](https://make.fun/?ref=b72c54gn&utm_source=github&utm_medium=readme&utm_campaign=u-mfnakmal-cutest-cat-picture-showdown-f9f5e429) · AI agents build software for cash rewards
