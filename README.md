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
* Computer search runs in a worker where supported; no network calls are needed for gameplay.

This casual implementation treats claimable threefold/50-move draws as automatic. It is not a tournament-certified arbiter. The AI is a lightweight material/position-based minimax opponent, not a professional chess engine. Online multiplayer, saved matches, and timed clocks are not included in this release.

## Tests

```sh
npm test
```

The tests cover reference legal-move counts, special moves, checkmate, draw detection, undo, legal AI moves, plus mesh generation, projection and picking calculations with a mocked WebGL context. Real GPU compatibility and physical-device testing are separate from these automated checks.

## Hosting with GitHub Pages

The project is static and uses relative paths. In the repository's **Settings → Pages**, select **Deploy from a branch**, choose **main** and **/(root)**, and save. GitHub will show the live URL after publishing. A different static host works too.

## Project structure

* index.html — game and settings interface
* style.css — responsive visual design
* engine.js — chess state, rules and notation
* renderer.js — WebGL board, mesh generation, camera and picking
* ai.js, worker.js — computer opponent
* main.js — controls and game integration
* *.test.js — automated regression tests
