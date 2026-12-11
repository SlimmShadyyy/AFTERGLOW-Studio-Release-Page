# SIGNAL // 04: AFTERGLOW — Studio Release Page

A tactile hardware-inspired one-page release hub for **MONO//FORM** (an AI film and music studio), built with React, Vite, and the Web Audio API.

## What It Does

- **Interactive Audio & Film Deck**: Switch between a real-time **Web Audio API 4-stem synthesizer** (`SYNTH`, `SUB`, `CLOCK`, `TAPE`) with an OLED frequency oscilloscope and low-pass filter fader, or **Film Trailer** mode (2.39:1 studio screening reel with 24fps SMPTE timecode + switchable YouTube embed).
- **Scene Cue Markers**: Clickable chapter timestamps that jump playback directly to key moments of the track/film.
- **Tactile Hardware UI**: Inspired by Teenage Engineering and Dieter Rams industrial design — anodized Daylight and Obsidian chassis modes, optional mechanical switch UI SFX, keyboard shortcuts (`Space`, `M`, `T`), and a sticky mobile transport dock.
- **Studio Utilities**: Streaming/screening platform links, production credits ledger, collapsible AI pipeline log, one-click link sharing, and downloadable `.txt` press sheet.

## Run Locally

```bash
npm install
npm run dev
```

Build for production:

```bash
npm run build
npm run preview
```

## Tech Stack

- **Framework**: React 18 + Vite
- **Audio**: Web Audio API (zero external MP3 dependencies)
- **Visuals**: HTML5 Canvas oscilloscope + custom CSS hardware design tokens + `lucide-react`
