# FishLite — Mobile Chess Trainer & Puzzles (UE5 WebView Ready)

A zero-dependency, 100% offline **plain HTML / CSS / JavaScript** chess trainer and tactical puzzle app inspired by Chess.com's dark mode, built specifically for embedded mobile phone viewports (such as a **UE5 WebBrowser / CEF** widget).

## Zero-Config UE5 Integration

- **No build step, no frameworks, no external URLs** — all SVG chess pieces, procedural Web Audio sound effects, engine logic, and puzzles are bundled locally.
- **Works directly over `file://` or HTTP** — uses classic `<script>` tags (no ES module CORS errors on `file://` URLs) and pure JS (no WASM / `SharedArrayBuffer` / Web Worker restrictions in CEF).
- **Safe in restricted browsers** — zero `alert()`/`confirm()` dialogs, and `localStorage` + `AudioContext` degrade gracefully if disabled.
- **Fills 100% of the phone viewport** — simply point your mod's phone WebBrowser widget at `index.html`.

## Features

### 1. Tactical Puzzle Mode (Default) & Move-by-Move Explanations
- **24 curated puzzles** (6 per tier across **Beginner**, **Intermediate**, **Advanced**, and **Master**, ratings 580 → 2080) covering Kiss of Death, Back-Rank Mate, Royal & Shadow Forks, Absolute Pin, Skewer, Discovered Attack, Removing the Defender, Queen Sacrifice, Twin Diagonal Fork, Anastasia's Mate, Promotion Mate, Knight Spring Mate, Philidor's Smothered Mate (both sides), En Passant Mate, Knight Underpromotion, Overloaded Queen Deflection, Boden's Mate, Légal's Trap, Morphy's Opera Game, Réti's Double Check, Zwischenzug, and Damiano's Immortal.
- Automatically opens on the player's first unsolved puzzle, with animated opponent setup moves, progressive 2-stage hints (piece highlight → full arrow), and retry feedback.
- **Interactive Move-by-Move Explanation Walkthrough** after solving (or via the **Explain** button): step through every move with `Prev` / `Next` / `Auto-Play`, colored board arrows illustrating threats and pins, per-move tactical explanations, and a key takeaway summary.

### 2. Trainer Mode (Play vs. Engine)
- **Built-in pure-JS engine (`FishLite`)** with tapered piece-square tables, iterative-deepening alpha-beta search, quiescence search, transposition table, and an opening book.
- **4 Bot Personas**: *Pawn Bot (600)*, *Knight Bot (1050)*, *Rook Bot (1450)*, and *FishLite Pro (1850)*.
- **Live Evaluation Bar** and **Chess.com-style Coach Feedback** (`★ Best Move`, `! Excellent`, `✓ Good`, `?! Inaccuracy`, `? Mistake`, `?? Blunder`) with one-tap **Show Best Arrow** and **Retry**.
- **Interactive Move History** (tap any past move to inspect the board), **Hints**, **Undo**, **Flip Board**, and **Post-Game Accuracy Summary**.

## Project Structure

```text
├── index.html          # App entry point
├── css/
│   └── style.css       # Mobile-first Chess.com dark mode stylesheet
└── js/
    ├── chess-rules.js  # Complete FIDE rules, FEN, SAN/UCI, perft-verified
    ├── engine.js       # FishLite pure-JS alpha-beta engine & coach analyzer
    ├── puzzles.js      # Curated puzzles & move-by-move explanations
    ├── pieces.js       # Inline SVG Staunton pieces
    ├── sound.js        # Web Audio API procedural sound effects
    └── app.js          # UI controller (click-to-move + drag-and-drop)
```

## Adding More Puzzles

Append a new entry to the `PUZZLES` array in `js/puzzles.js`:

```js
{
  id: 'p13-my-tactic',
  title: 'My Custom Tactic',
  difficulty: 'Intermediate', // 'Beginner' | 'Intermediate' | 'Advanced' | 'Master'
  rating: 1200,
  theme: 'Knight Fork',
  playerColor: 'w',
  fen: '...',                 // Position BEFORE setupMove
  setupMove: { uci: '...', explanation: '...' }, // Optional
  summary: 'Overall tactical takeaway shown at the end.',
  solution: [
    {
      uci: 'e2e4',
      role: 'player',         // Alternates 'player' and 'opponent'
      title: 'Step Title',
      explanation: 'Why this move works.',
      arrows: [{ from: 'e2', to: 'e4', color: 'green' }] // green | red | yellow | blue
    }
  ]
}
```
