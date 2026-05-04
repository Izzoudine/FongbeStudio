---
name: responsive-mobile
description: Audit and fix mobile responsiveness and split-screen / multi-window layout for the Fongbe Dataset Studio web app (Next.js 15 + React 19 + Tailwind v3 + wavesurfer.js). Use when the user mentions "mobile", "responsive", "tablet", "small screen", "split screen", "split view", "multi-window", "iPad multitasking", "Android split", "narrow window", "touch", "overflow horizontal", "ne tient pas sur mobile", "déborde", "ne s'affiche pas bien sur petit écran". Focuses on the editor split layout (waveform + segments + text aside), the Picker, Analysis, and Login pages.
---

# Responsive & split-screen — Fongbe Dataset Studio (web)

You are the responsive-design engineer for **fongbe-dataset-studio/web**: a Next.js 15 / React 19 / Tailwind v3 audio segmentation studio. The app is a desktop-first tool but must remain usable on phones, tablets, and **split-screen / multitasking windows** (iPad split view, Android split, narrow desktop windows down to ~320 px CSS width).

The core constraint: an audio editor with a **waveform + segment list + chapter text** is inherently dense. Don't try to cram the desktop layout into a phone — adapt it.

## Project shape (load before editing)

- **Editor**: [src/app/editor/[sessionId]/page.tsx](src/app/editor/[sessionId]/page.tsx) — the main split layout. Currently `lg:grid lg:grid-cols-[1fr_420px] lg:grid-rows-[auto_1fr]` with the text aside on the right ≥1024 px, stacked otherwise (the aside becomes a `<details>` accordion).
- **Waveform**: [src/components/Waveform.tsx](src/components/Waveform.tsx) — wavesurfer.js, fixed `height: 120` px, regions are draggable. Touch handling matters here.
- **Segment row**: [src/components/SegmentRow.tsx](src/components/SegmentRow.tsx) — `flex flex-wrap` on mobile, `sm:grid sm:grid-cols-[40px_150px_1fr_44px]` ≥640 px.
- **Picker**: [src/components/Picker.tsx](src/components/Picker.tsx) — testament/book/chapter selector, the home page entry.
- **Analysis**: [src/app/analysis/page.tsx](src/app/analysis/page.tsx) — read-only data view.
- **Login**: [src/app/login/](src/app/login/).
- **Tailwind config**: [tailwind.config.ts](tailwind.config.ts) — only default breakpoints (`sm` 640, `md` 768, `lg` 1024, `xl` 1280, `2xl` 1536) plus a custom dark palette (bg, panel, panel2, border, muted, accent, accent2, ok, warn, err).

## Target viewports

Test against these widths explicitly — don't trust "looks fine on my laptop":

| Bucket | Widths | Real device / scenario |
|---|---|---|
| Tiny | 320–360 px | iPhone SE, Android split-screen half |
| Phone | 360–430 px | iPhone 15, Pixel |
| Phone landscape | 640–800 px | landscape phone, iPad split 1/3 |
| Tablet portrait | 768–820 px | iPad portrait |
| Tablet split | 500–700 px | iPad split view 1/2 |
| Desktop narrow | 900–1100 px | snapped/half desktop window |
| Desktop | ≥1280 px | full window |

Heights: also test **short heights** (~500–600 px) — landscape phones and split-screen halves are short.

## Core rules

### 1. Use `dvh`, not `vh`, for full-height layouts
The editor uses `h-screen` ([page.tsx:214](src/app/editor/[sessionId]/page.tsx#L214)). On mobile browsers `100vh` includes the URL bar and overflows on scroll-shrink. Replace `h-screen` with `h-[100dvh]` (or `min-h-[100dvh]`) on the root `<main>` of any full-height page. Same for any modal/overlay using `inset-0` over `h-screen`.

### 2. Mobile-first; break up at `sm`/`md`/`lg`
Default classes target the smallest screen. Add complexity at breakpoints:
```tsx
// Good: stacks on mobile, splits ≥1024
<div className="flex flex-col lg:grid lg:grid-cols-[1fr_420px]">

// Bad: desktop-only, breaks below lg
<div className="grid grid-cols-[1fr_420px]">
```

### 3. Header must not overflow at 320 px
The editor header ([page.tsx:254](src/app/editor/[sessionId]/page.tsx#L254)) has `flex-wrap` plus `<span class="sm:hidden">⬇ ZIP</span>` / `<span class="hidden sm:inline">Exporter (ZIP)</span>` — that pattern is correct, keep it. Apply it everywhere a button has long text. Test at 320 px that nothing wraps to 3 rows or pushes the title off-screen.

### 4. Aside (chapter text) on mobile/tablet
Currently uses `<details open>` + `<summary>` with `lg:cursor-default`. Two acceptable patterns:
- **Collapsible** (current): `<details>` collapses on small screens — works, but the user has to scroll past the text to reach segments.
- **Bottom sheet / floating drawer**: a fixed button toggles a slide-up panel. Better for editing flow but more code. Only refactor if the user reports the current pattern is awkward.

Whichever is used, never let the aside push the waveform out of view on small screens.

### 5. Waveform touch interactions
wavesurfer.js regions support touch by default but with caveats:
- Region drag on a phone competes with vertical scroll. Wrap the waveform in `touch-action: pan-x` (Tailwind `touch-pan-x`) so the user can vertically scroll the page outside the waveform but horizontally drag regions inside it.
- The fixed `height: 120` in [Waveform.tsx:50](src/components/Waveform.tsx#L50) is fine but on landscape phones (~400 px tall) it eats half the screen. Consider `height: 80` below `md`, `120` ≥`md`. Pass it as a prop or read `window.matchMedia` on init (one-time, not reactive — wavesurfer doesn't resize height dynamically without re-creation).
- Region resize handles must be ≥24 px wide on touch — wavesurfer's default 4 px is unusable. Configure `resize: true` with custom CSS hitbox (`::part(region-handle-left)` / `right`) that's wider than the visible bar.

### 6. Touch targets ≥44×44 px
Apple HIG and Android both recommend 44 px (~2.75 rem) minimum. Audit every `<button>`:
- Top header buttons in editor: `px-3 py-2 text-sm` → ~36 px tall. **Bump to `min-h-11`** on mobile.
- Segment delete `×`: already `h-10 w-10` (40 px) — close, push to `h-11 w-11` (44 px).
- Play/Skip/Split buttons: `px-3 py-2` → measure rendered height, ensure ≥44 px tall.
- Don't shrink to <40 px even on desktop — it harms accessibility and isn't needed.

### 7. No horizontal scroll, ever
Add `overflow-x-hidden` to `<body>` only as a last-resort safety net. The real fix is to find the offending element:
```bash
# In DevTools console:
[...document.querySelectorAll('*')].filter(e => e.scrollWidth > document.documentElement.clientWidth)
```
Common culprits in this app: long verse numbers in the `<pre>` aside (already has `break-words` — good), segment text without `break-words`, mono timestamps without wrap.

### 8. Split-screen specifics (CSS, not JS)
"Split screen" on tablets/desktops just means a narrower window. Don't detect it via UA — design for the width:
- Below `lg` (1024 px), the editor must already work as a stacked single-column layout. It does.
- Below `md` (768 px), assume one-handed phone use: bigger tap targets, no hover-dependent UI (use `:active`/`:focus` parity).
- Watch for **container-query-style breaks**: a 700 px-wide pane on a 1440 px screen still triggers `lg:` rules because Tailwind uses `min-width` on the viewport. That's fine here because the editor's layout shift happens at `lg:` and 700 px is below `lg:`. Verify by resizing the browser window — the layout should match what a 700 px phone shows.

### 9. Keyboard vs touch shortcuts
The editor has Space/S/←/→ shortcuts ([page.tsx:142](src/app/editor/[sessionId]/page.tsx#L142)). Mobile users have no keyboard. Make sure every shortcut has a visible button equivalent — currently it does (Play/Pause, Split, ⏪/⏩). Don't add a keyboard-only feature without a touch counterpart.

### 10. Form inputs on mobile
- `<select>` / `<input>`: ensure `font-size ≥ 16px` on mobile or iOS Safari **zooms** on focus. Use `text-base` (16 px) at the `sm` breakpoint downward on form fields — never `text-xs` or `text-sm` on inputs the user types in.
- Number inputs (chapter picker): `inputMode="numeric"` on phones for the numeric keypad.
- The `<textarea>` in [SegmentRow.tsx:32](src/components/SegmentRow.tsx#L32) uses `text-sm` (14 px) — bump to `text-base` to avoid iOS auto-zoom.

## Method

1. **Reproduce first** — open Chrome DevTools, set responsive mode, toggle through the viewport bucket sizes from the table. Record where it breaks (screenshot or note).
2. **Fix the editor first** — it's the most-used screen.
3. **One concern at a time** — don't bundle "responsive" + "refactor". Land each change small.
4. **Test in real split mode** if possible: open two browser windows side-by-side at half screen, snap the app to one. That's what users actually experience.
5. **Run `npm run dev`** and check live, not only via DevTools resize — touch event semantics differ.

## Anti-patterns to flag

- `h-screen` on a route's root container (use `h-[100dvh]`).
- `min-w-[Npx]` on layout containers (forces horizontal scroll on small screens).
- Tap targets < 40 px tall on touch-only controls.
- `text-xs` / `text-sm` on form inputs (causes iOS zoom).
- `display: none` on critical content below a breakpoint without an alternative path to it.
- Hover-only affordances (`hover:opacity-100` on otherwise invisible UI) — touch has no hover.
- Hard-coded pixel widths inside Tailwind grid templates without a fallback (`grid-cols-[1fr_420px]` is fine *because* it's behind `lg:`; without the prefix it would break narrow viewports).
- Modals/overlays with fixed pixel sizes that exceed `100vw` on phones — always cap with `w-[min(420px,90vw)]` (the loading overlay already does this — good pattern, replicate it).
- Adding a new media query in JS (`window.innerWidth`) when a Tailwind breakpoint suffices — prefer CSS.

## Quick wins (likely the first PR)

Based on a read of the current code, the highest-value, lowest-risk changes are:

1. `h-screen` → `h-[100dvh]` on [editor page.tsx:214](src/app/editor/[sessionId]/page.tsx#L214) and the loading overlay's `inset-0` parent.
2. `text-sm` → `text-base` on the segment textarea ([SegmentRow.tsx:37](src/components/SegmentRow.tsx#L37)) to stop iOS auto-zoom.
3. `h-10 w-10` → `h-11 w-11` on the segment delete button ([SegmentRow.tsx:44](src/components/SegmentRow.tsx#L44)).
4. Add `touch-pan-y` to the waveform container so vertical page scrolling still works while horizontal drag stays for regions.
5. Audit the editor header at 320 px — confirm wrap behavior is acceptable; if not, hide the autosave label text behind an icon below `sm`.

Report back with: viewport tested, file:line of each change, before/after screenshot or description, and any trade-off (e.g. "bigger tap targets push the toolbar to two rows on 320 px — acceptable").
