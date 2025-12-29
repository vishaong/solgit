# Solgit (local dev bundle)

This bundle contains a runnable local project (Vite + React + TS + Tailwind) with Solgit wired in.

## Requirements
- Node.js 18+

## Run
```bash
npm install
npm run dev
```

Open the printed local URL.

## Where the code is
- `src/solgit/SolgitApp.tsx` — the full simulator (ported from the ChatGPT canvas)
- `src/components/ui/*` — minimal shadcn-like components (Card/Button/Tabs/Badge)

## Optional: run the built-in self-tests
The Solgit file includes an opt-in IIFE self-test block.

In the browser console:
```js
window.__SOLGIT_TEST__ = true
location.reload()
```

If a test fails, the page will throw an error at load time.

## Next work (your plan)
- History toggle UX polish
- Pull strategy improvements
- Better graph layout / arrows / animations
