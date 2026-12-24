# Ivory & Obsidian · 3D Chess

An original, lightweight browser chess game with procedural 3D chess pieces with WebGL or software rendering, an orbit camera, a keyboard-accessible 2D view, and a dependency-free chess engine.

## Play

Open the game through your web host or serve the repository locally:

```sh
python3 -m http.server 8000
```

Visit http://localhost:8000. No accounts, API keys, backend, package installation, or external runtime assets are needed. A web server is required for JavaScript modules and the computer worker; opening index.html directly from disk is not supported.

Select a piece, then a highlighted destination. Drag on the board to rotate the camera; scroll or use the zoom controls to change distance. Use 2D view for keyboard play or when 3D rendering is unavailable. A Canvas software renderer maintains the 3D board on devices without WebGL.

## Features

* Play a friend on the same device, or the built-in computer at Beginner, Medium or Hard difficulty.
* Choose White, Black, or a random side for computer games.
* Legal move highlighting, checks, checkmate, stalemate, castling, en passant, and all four pawn promotion choices.
* Automatic draws for threefold repetition, the 50-move rule, and common insufficient-material positions.
* Undo, captured pieces, algebraic move history, and PGN copying.
* Rotatable original 3D pieces, top-down camera, responsive interface and 2D fallback.
* Four board themes: Classic Walnut, Marble & Gold, Jade Garden, Midnight Blue. The selected theme persists locally.
* Animated moves, castling rook movement, and capture particles/rings (including en passant). 2D mode also animates movements; system reduced-motion preferences disable animation.
* Untimed or timed games with presets from 1–30 minutes, custom base time from 1–180 minutes per player, and optional 0–60 second Fischer increment.
* Match library: save up to 30 named snapshots, open/resume or delete them, and review moves with first/previous/next/last, slider and automatic playback.
* The current match is automatically checkpointed after moves and when leaving the page. Reopening restores the most recent checkpoint in a paused state. Saved matches and theme preferences stay in this browser's local storage. They do not sync across devices, and clearing site data removes them.
* In timed games the clock starts when Start game or Resume match is pressed. The active clock continues in background tabs and while the settings/promotion dialogs are open; saved/reopened matches and replay are paused. Undo restores the recorded clock snapshot. Time is client-side and intended for casual play.
* Computer search runs in a worker where supported; no network calls are needed for gameplay.

This casual implementation treats claimable threefold/50-move draws as automatic. It is not a tournament-certified arbiter. The AI is a lightweight material/position-based minimax opponent, not a professional chess engine. Online multiplayer is not included in this release. Timeouts are decided by flag fall, except that a bare opposing king cannot win; the full FIDE mating-possibility analysis is not implemented.

## Tests

```sh
npm test
```

The tests cover reference legal-move counts, special moves, checkmate, draw detection, undo, legal AI moves, plus mesh generation, projection, picking, animation and theme consistency, time expiry and increments, save/restore and replay isolation. The rendering tests use mocked canvas/WebGL contexts. Real GPU compatibility and physical-device testing are separate from these automated checks.

## Hosting with GitHub Pages

The project is static and uses relative paths. In the repository's **Settings → Pages**, select **Deploy from a branch**, choose **main** and **/(root)**, and save. GitHub will show the live URL after publishing. A different static host works too.

## Project structure

* index.html — game and settings interface
* style.css — responsive visual design
* engine.js — chess state, rules and notation
* renderer.js — WebGL board, mesh generation, camera and picking
* ai.js, worker.js — computer opponent
* main.js — controls and game integration
* match.js — match clocks, snapshots, storage, restore and replay
* themes.js — shared board palettes
* animation.js — move transitions and capture effects
* *.test.js — automated regression tests
