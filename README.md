# Fast Lane Deluxe

A hand-illustrated modern remake of the 1991 Sierra life-simulation board game classic *Jones in the Fast Lane*, built for both phone (installable PWA) and desktop PC with private family access.

## Features
- **Two Selectable Editions in the Main Menu**
  - **Classic 1991 Edition**: All 13 classic clockwise locations, 60-hour weekly Brass Town Clock, 39 career roles across 9 workplaces, 11 Hi-Tech U degrees (with Computer & 3-book Extra Credit discounts), dynamic economy & 3-tier market crashes, Stock Broker with T-Bills, Rent lock-in & garnishment, Low-Cost Housing vs. Le Security Apartments, Pawn Shop, Z-Mart 6 rotating deals, Lottery, Daily Gazette, Wild Willy muggings & burglaries, wooden barrel clothes, *Oh, What a Weekend!* postcards, and strategic **Jones** AI.
  - **Modern Fast Lane Edition**: Contemporary reimagining around the same 4-goal weekly clock loop with modern careers, smart-home tech, ETFs/markets, café culture, and **Avery** AI.
- **Play Modes**
  - **Solo vs. Rival AI** (cloud-synced across phone & PC)
  - **Online Family Rooms** (real-time turn-by-turn multiplayer across separate devices)
  - **Local Pass & Play** (shared screen hotseat)
  - **Family Hall of Fame** leaderboard
- **Private Family Allowlist**: Enforced via Google Sign-In, backend ID token verification, and audited Firestore Security Rules.
- **Audio & Voice Studio**: Procedural board music for both editions, tactile sound effects, and voiced store clerks with full volume/mute controls.

## Local Development
```bash
npm install
npm test
npm run build
npm start
```
