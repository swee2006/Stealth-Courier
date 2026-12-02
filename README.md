# STEALTH COURIER

A top-down 2D pixel-art stealth infiltration game built with **HTML5**, **CSS3**, **JavaScript (ES6+)**, **Phaser 3 (Canvas Renderer)**, **Web Audio API**, and **LocalStorage**.

## Features

- **Phaser 3 Canvas Renderer**: Crisp `pixelArt` rendering with animated 2D spritesheets (`courier`, `guard`, `camera`, `items`, `tiles`, `fx`).
- **Three Complete Playable Sectors**:
  1. **Sector 01 — Neon Alleyway (Data Drop)**: 2 encrypted packages, 2 patrolling guards, 1 sweeping camera.
  2. **Sector 02 — Vault Corridor (Cipher Relay)**: 3 encrypted packages, 1 security node terminal, 3 guards, 2 cameras.
  3. **Sector 03 — Citadel Core (Blackout Extraction)**: 4 encrypted packages, 2 security node terminals, 4 guards, 3 cameras.
- **Guard AI & Security Cameras**:
  - Wall-occluded raycasted vision cones.
  - Patrol, Suspicious (`?`), Alert/Chase (`!`), and Search AI states.
  - Sweeping security cameras with lock-on detection; hacking security terminals disables cameras for 12 seconds.
- **Stealth & Hiding Mechanics**:
  - **Sneak (`Shift` / Touch `SNEAK`)**: Reduces movement speed and enemy detection range.
  - **Shadow Zones**: Dark striped floor alcoves reduce your visibility range.
  - **Stealth Lockers**: Press `E` / `Space` (or `HIDE / ACT`) near vented pods to hide completely from patrols and cameras.
- **Progression, Score & Storage**:
  - Live timer, score breakdown (base, packages, nodes, time bonus, stealth bonus), 1–3 star rating, and sector unlocking saved in `localStorage`.
- **Responsive Mobile Touch Controls**:
  - Virtual analog joystick, `SNEAK` toggle, and `HIDE / ACT` button (auto-enabled on touch devices or toggled via `TOUCH HUD`).
- **Web Audio API**:
  - Loads `.wav` sound effects from `assets/audio/` via `AudioContext` with synthesized Web Audio API fallback and procedural stealth footsteps.

## Controls

| Action | Keyboard | Mobile / Touch |
| :--- | :--- | :--- |
| Move | `W A S D` or `Arrow Keys` | Virtual Joystick |
| Sneak | Hold `Shift` | `SNEAK` button |
| Hide / Hack Node | `E` or `Space` | `HIDE / ACT` button |
| Pause / Resume | `Esc` or `P` | Top-right `⏸` button |
| Mute / Unmute | `M` | Top-right `🔊` button |

## Project Structure

```text
.
├── index.html
├── style.css
├── game.js
├── README.md
└── assets/
    ├── images/
    │   ├── camera.png
    │   ├── courier.png
    │   ├── fx.png
    │   ├── guard.png
    │   ├── items.png
    │   └── tiles.png
    ├── audio/
    │   ├── alert.wav
    │   ├── click.wav
    │   ├── gameover.wav
    │   ├── hack.wav
    │   ├── hide.wav
    │   ├── pickup.wav
    │   ├── suspicion.wav
    │   └── win.wav
    └── vendor/
        └── phaser.min.js
```

## Running Locally & Deploying to GitHub Pages

This project is 100% static and uses relative file paths (`./assets/...`), requiring no backend server or database.

- **Local preview**: Serve the folder with any static HTTP server (for example `npx serve .`) and open the URL in a modern browser.
- **GitHub Pages**:
  1. Upload all project files (preserving the `assets/` directory) to a public GitHub repository.
  2. Go to **Settings → Pages** in your repository.
  3. Under **Build and deployment**, select **Deploy from a branch** (`main` / `/ (root)`) and save.
  4. Open the published GitHub Pages URL to play.
