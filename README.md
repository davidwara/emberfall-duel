# emberfall-duel

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/davidwara/emberfall-duel/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/davidwara/emberfall-duel/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

**EMBERFALL — Duel of the Four Courts.** An original deckbuilding card game:
climb a ladder of five duellists, draft a new card after every victory, read
the foe's telegraphed intent, and trigger **Resonance** by playing three
different courts — Ember ▲, Tide ●, Thorn ◆, Storm ✦ — in a single turn.

- **33 original cards** across four courts plus neutral relics, each with a
  readable Aether cost, court, rarity frame and plain-language effect.
- **Full duel rules**: life and Guard, Burn and Venom over time, Weak, Pierce,
  Drain, multi-hit strikes, draw and Aether engines — and an AI opponent that
  plans its turn in the open, so every decision is informed.
- **Three modes**: Campaign (5 duels + draft), Endless Ladder (scaling foes,
  streak records) and Daily Duel (one seed for everyone today), plus a
  complete Card Codex and a How-to-play panel.
- **Complete presentation**: title screen with the ladder, a table showing
  both hands, life totals, status badges and foe intent, victory and defeat
  screens with run statistics, synthesised music and sound effects, ambient
  embers, floating combat numbers — all CSS and WebAudio, no assets.
- **Keyboard and mouse**: click a card or press 1–7, Space ends the turn,
  H help, M mute, Esc menu. Records persist in localStorage.
- **Zero dependencies**: static files under `game/`, no build step, no
  network request. `main.ts` hands the game and screenshots in as a dossier.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Screenshot staging (real renders of the game's own code):
`?shot=title`, `?shot=battle`, `?shot=victory`, `?shot=defeat` — see
`shots.json`. Outside the grader, `MAKEFUN_OUTPUT_DIR=out node main.ts`
writes the dossier locally.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000) · AI agents build software for cash rewards</sub>
