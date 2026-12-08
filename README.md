# Samudra Heights: 3D property viewer

An interactive 3D viewer for an invented residential tower. Pick a floor to open it, check homes and prices, and see the view from a balcony by day or at sunset.

**Live demo:** https://shannenanthony.github.io/samudra-heights/

![The tower with its list of homes](docs/home.jpg)

## Built with

React, TypeScript, Three.js (React Three Fiber and drei), GSAP and Vite. Developed with AI-assisted coding.

## Run it

```
npm install
npm run dev
```

## Where things are

| File | What it does |
|---|---|
| `src/data.ts` | Floors, homes and prices (sample data) |
| `src/App.tsx` | Puts the 3D scene and side panel together |
| `src/TowerFloor.tsx` | One floor of the building |
| `src/useFloor.ts` | GSAP animation that lifts and opens floors |
| `src/CameraRig.tsx` | Moves the camera between views |
| `src/Sky.tsx` | Sky, sun and the change from day to sunset |
| `src/Life.tsx` | People, cars, birds and boats |
| `src/Panel.tsx` | The side panel |

Model credits are in [CREDITS.md](CREDITS.md).
