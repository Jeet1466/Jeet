# Design System — Jeet Patel Portfolio (`Kinetic Portfolio & System Architect Admin`)

A **Cyberpunk Minimalist / Kinetic Technical** design system built for a high-performance 3D developer portfolio. It pairs a deep obsidian-carbon canvas with sharp acid-volt (`#dfff00`) and telemetry cyan (`#00f0ff`) accents, brutalist uppercase display typography, monospaced technical metadata, glassmorphic dark panels, and GPU-accelerated scroll choreography.

---

## 1. Visual Identity & Aesthetic Principles

- **Theme**: Dark-mode only (`<html lang="en" class="dark">`, `theme-color: #121414`).
- **Aesthetic**: Cyberpunk Minimalist / Industrial Terminal — stark contrast, technical bracketing (`[ SECTION // SUBTITLE ]`, `{ DATA:ABOUT_ME }`), hairline borders (`border-white/10`), and sharp geometric corners (`rounded-xs`, `rounded-sm`, `rounded-md`).
- **Energy**: High-signal acid-volt highlights reserved strictly for primary actions, active/focus states, progress traces, and brand marks.
- **Depth**: Layered via subtle matrix grid backgrounds, blurred dual-color ambient nebulae, glass panels (`backdrop-filter: blur`), scroll-driven 3D perspective transforms, and cursor-tracking radial spotlights.
- **Anti-Clutter**: Transparent floating navigation chrome, clean unobscured 3D hero viewport, text-only scroll cues, and reduced visual noise on inactive cards.

---

## 2. Color System

### Core Surfaces & Neutrals

| Token / Role | Hex / Value | Usage |
| :--- | :--- | :--- |
| Deep Stage / Abyss | `#0a0c0c` | 3D hero background, fullscreen 3D modal, nav overlay (`bg-[#0a0c0c]/98`), Expertise section |
| Track / Footer Base | `#0d0f0f` | Footer background, scrollbar track |
| Nested Surface / Inset | `#0e1010` | Project specs box, metric tiles, image frame backing |
| Primary Canvas | `#121414` | `body` background, Projects section, Contact modal, hero inner screen overlay |
| Elevated Section | `#141616` | Newsletter section, mobile domain selector bar, active Expertise card (`95%`) |
| Card Active / Header | `#151818` / `#151819` | Active Project card, Fides chat header |
| Control / Chip Surface | `#161818` | Filter bar container, tag pills, technical badges |
| Input / Button Surface | `#181a1a` / `#1b1e20` | Form inputs, inactive buttons, Fides chat bubbles |
| Hover / Track Rail | `#1e2020` / `#202222` | Progress bar track, inactive filter hover |
| Scrollbar Thumb | `#282a2a` | Default custom scrollbar thumb |
| Primary Text | `#e2e2e2` | Default body text (`#ffffff` for display headings and primary labels) |
| Secondary / Warm Mute | `#c6c9ab` | Prose copy, descriptions, nav footer metadata, link defaults |
| Tertiary / Cool Mute | `#a0a5a5` | Sub-captions, helper copy |
| Hairline Border | `rgba(255, 255, 255, 0.08–0.15)` | Card outlines, section dividers, input borders |

### Brand & Accent Palette

| Token / Role | Hex / Value | Usage |
| :--- | :--- | :--- |
| **Acid Volt (Primary)** | `#dfff00` | Brand mark, primary CTAs, active card rings/bars, typewriter cursor, ticker bar background, focus tags, scroll-to-top/hover scrollbar thumb, text selection |
| **Telemetry Cyan (Secondary)** | `#00f0ff` / `#00e5ff` | Gradient rail/border endings, Expertise subtitles, latency metrics, secondary ambient glow, Fides visor/ring accents |
| **Status Green (Uptime)** | `#a0ffa0` | Uptime metric readout |
| **Star Amber** | `amber-300` / `amber-400` | GitHub star counts on project cards |
| **Error Red** | `red-400` / `red-500` | Newsletter validation error toast (`bg-red-500/10 border-red-500`) |

### Gradients

- **Top Energy Trace / Rail**: `linear-gradient(to right, #dfff00, #00f0ff, #dfff00)` (or vertical `to-b` for Expertise rail).
- **Stream Progress Bar**: `linear-gradient(to right, #dfff00, cyan-400)`.
- **Hero Screen Radial Wash**: `radial-gradient(circle at 50% 20%, rgba(223, 255, 0, 0.05) 0%, transparent 60%)`.
- **Card Spotlight Glow**: `bg-radial from-[#dfff00]/16 via-[#00f0ff]/6 to-transparent` (scroll) / `from-[#dfff00]/12 via-[#00f0ff]/5` (pointer).
- **Specular Sheen Sweep**: `linear-gradient(to right, transparent, rgba(255,255,255,0.10), transparent)` skewed `-20deg` / `-22deg`.
- **Bio Callout Backdrop**: `linear-gradient(to right, rgba(51,53,53,0.3), transparent)` (hero) / `from-[#dfff00]/5 to-transparent` (Expertise).

### Language Badge Palette (`GITHUB_LANGUAGE_COLORS`)

| Language | Hex | Language | Hex |
| :--- | :--- | :--- | :--- |
| TypeScript | `#3178c6` | CSS | `#563d7c` |
| JavaScript | `#f1e05a` | Rust | `#dea584` |
| Python | `#3572A5` | Go | `#00ADD8` |
| C++ | `#f34b7d` | Shell | `#89e051` |
| C | `#555555` | Vue | `#41b883` |
| HTML | `#e34c26` | Jupyter | `#DA5B0B` |

---

## 3. Typography

Loaded via Google Fonts in `index.html`:

- **Display (`font-display` / `h1–h4`)**: `'Outfit', sans-serif` — weights `400, 600, 700, 800, 900`. Used uppercase with tight tracking (`tracking-tight` / `tracking-tighter`) and heavy weight (`font-bold` / `font-black`).
- **Body**: `'Inter', -apple-system, BlinkMacSystemFont, sans-serif` — weights `300, 400, 500, 600, 700`. Antialiased with `text-rendering: optimizeLegibility`.
- **Technical / Mono (`font-mono`, `font-technical`, `code`, `pre`)**: `'JetBrains Mono', monospace` — weights `300, 400, 500, 700, 800` + italic `400`. Used for labels, brackets, telemetry, metrics, navigation triggers, inputs, and buttons.
- **Icon Font**: `Material Symbols Outlined` loaded in `index.html`; primary UI icons rendered via `lucide-react`.

### Type Scale

| Element | Font | Size | Weight / Tracking / Line Height |
| :--- | :--- | :--- | :--- |
| Hero Inner Name (`h2`) | Outfit | `clamp(2.15rem, 6.6vw, 5rem)` | `900`, `tracking-tighter`, `leading-[0.94]`, uppercase |
| Hero 3D HUD Name (`h1`) | Outfit | `clamp(1.85rem, 6.5vw, 4.5rem)` | `900`, `tracking-tighter`, `leading-[0.94]`, uppercase |
| Hero Typewriter Role | Outfit | `clamp(1.35rem, 4.8vw, 3.75rem)` / inner `clamp(1.6rem, 5vw, 4rem)` | `900`, `#dfff00`, `min-h-[1.18em]` |
| Nav Overlay Links | Outfit | `32px` → `48px` → `62px` | `900`, `tracking-tight`, uppercase |
| Section Display Heading | Outfit | `34px` → `48px` → `60px` (Projects: `30px`–`40px`, Newsletter: `32px`–`42px`) | `900`, `leading-[0.95]`, uppercase |
| Card Title (Expertise) | Outfit | `26px` → `40px` → `46px` | `900`, `leading-tight`, uppercase |
| Card Title (Projects) | Outfit | `20px` → `26px` → `30px` | `900`, `leading-tight`, uppercase |
| Navbar Brand Logo | Outfit | `clamp(1.15rem, 4vw, 1.875rem)` | `900`, `#dfff00`, `tracking-tight`, uppercase |
| Body Copy (Expertise / Bio) | Inter | `15px–18px` / `clamp(0.875rem, 1.55vw, 1.0625rem)` | `400`, `leading-relaxed`, `#c6c9ab` |
| Technical Bracket Tag | JetBrains Mono | `10px–12px` | `700`, `tracking-widest`, uppercase |
| Ticker Bar Text | JetBrains Mono | `11px` | `800`, `tracking-widest`, uppercase |
| Metrics / Counters | JetBrains Mono | `11px–12px` | `700`, `tabular-nums` |
| Micro Metadata / Legal | JetBrains Mono | `8px–10px` | `400–600`, `tracking-widest`, uppercase |

---

## 4. Surfaces, Grids & Utility Classes (`src/index.css`)

- **`.bg-grid`**: `32px × 32px` wireframe grid at `rgba(255, 255, 255, 0.04)`. Used by `MatrixBackground` at `opacity-25` with scroll parallax.
- **`.bg-grid-dense`**: `16px × 16px` acid-volt grid at `rgba(223, 255, 0, 0.06)`.
- **`.glass-panel`**: `rgba(26, 28, 28, 0.7)`, `backdrop-filter: blur(12px)`, `1px solid rgba(255, 255, 255, 0.08)`.
- **`.glass-panel-accent`**: `rgba(22, 24, 24, 0.85)`, `backdrop-filter: blur(16px)`, `1px solid rgba(223, 255, 0, 0.2)`.
- **`.hazard-border`**: `border-bottom: 1px solid rgba(223, 255, 0, 0.2)`.
- **`.kinetic-hover`**: `transition: all 0.2s cubic-bezier(0.25, 0.46, 0.45, 0.94)`; on hover shifts `translateY(-2px)` and `filter: brightness(1.06)`.
- **`.typewriter-cursor`**: `8px` wide, `0.9em` tall solid `#dfff00` block blinking with `step-end 1s infinite`.
- **Corner Radius Scale**: Deliberately crisp — `rounded-xs` (`2px`, chips/chat bubbles), `rounded-sm` (`2–4px`, buttons/inputs/tags), `rounded-md` (`6px`, feature cards/modals), `rounded-full` (status dots, progress dots, glow orbs).
- **Custom Scrollbar**: `6px × 6px`, track `#0d0f0f`, thumb `#282a2a`, hover `#dfff00`.
- **Text Selection**: `selection:bg-[#dfff00] selection:text-[#121414]`.

---

## 5. Layout Architecture & Page Flow

The public portfolio flows vertically inside a `min-h-screen flex flex-col` shell (switching entirely to `<AdminPanel />` when `#admin`, `?admin`, or `Ctrl/Cmd+Shift+A` / `Alt+A` is triggered):

1. **Global Floating Chrome**
   - **`Navbar`**: Fixed transparent header (`p-4 sm:p-6 md:p-8`, `pointer-events-none` container). Left: uppercase `#dfff00` owner wordmark resetting 3D stage & scrolling to top. Right: solid `#dfff00` **Contact** CTA + outlined **MENU** button.
   - **Navigation Matrix Overlay**: Fullscreen `bg-[#0a0c0c]/98 backdrop-blur-2xl` drawer with bracketed header (`[ NAVIGATION_MATRIX // SYSTEM_ROOT ]`), `CLOSE [ESC]` button, four oversized numbered links (`01 // 3D Stage & Rig`, `02 // What I Do`, `03 // Projects & Work`, `04 // Kinetic Dispatch`) with horizontal hover shift, and bottom operator strip.
   - **`FloatingBot` ("Fides")**: Fixed top-right (`top-20 sm:top-22 right-3 sm:right-8 z-[45]`) interactive 104×104px Three.js floating drone with orbiting `#dfff00` and `#00e5ff` torus rings, cursor-tracking eyes with cycling kaomoji faces, spin-on-click animation, and an expandable local assistant chat panel (`w-[348px]` on desktop, `max-h-[min(65vh,450px)]`) with starter/follow-up chips and action links.

2. **Hero — `KineticScrollHero`**
   - Scroll track: `h-[200vh] sm:h-[220vh]` with sticky `h-[100dvh]` viewport.
   - Base layer: interactive `KineticDesktop3D` WebGL room.
   - HUD layer (fades out after `scrollProgress > 0.15`): Owner name + `#dfff00` typewriter role cycling (`MScIT Student.`, `Engineer.`, `Researcher.`, `System Architect.`), plus a clean bottom `Scroll Down` text cue (`opacity` fades after `0.12`).
   - Portal layer (`scrollProgress >= 0.82`): transitions seamlessly into the `#121414` inner screen displaying the oversized headline, `{ DATA:ABOUT_ME }` bracketed label, left-bordered bio callout, and scroll prompt.

3. **Telemetry Marquee — `TickerBar`**
   - Full-width solid `#dfff00` bar with `#121414` bold uppercase mono copy (`SYS_CORE_TEMP`, `CENTRALIZED_DB`, `DATA_NODES`, `LATENCY`, `UPTIME`, `KERNEL`, `SYSTEM_STATUS`) separated by `//`.
   - Continuous CSS marquee (`25s linear infinite`, pauses on hover) layered with scroll-velocity-driven horizontal shift, `skewX`, and moving highlight sheen.

4. **Section 01 — `ExpertiseFieldsSection` (`#section-domains`)**
   - Max width `1200px`, generous vertical rhythm (`py-24 sm:py-32`), `#0a0c0c` ground with subtle `MatrixBackground`.
   - Mobile (`< md`): sticky-style quick-jump pill bar (`AI / ML`, `Security`, `Systems`, `Cloud`).
   - Desktop (`>= md`): left-side `2px` vertical scroll-progress rail filling `#dfff00 → #00f0ff`, beside a stack of 4 full-width glass cards (`gap-10 sm:gap-12`).
   - Each card includes a top highlight bar, bracketed tag badge, 3-bar kinetic active equalizer, bold uppercase title, `#00f0ff` mono subtitle, left-bordered description, and animated bottom-right corner bracket.

5. **Section 02 — `ProjectsSection` (`#section-work`)**
   - Header with `[ SELECTED_ARCHITECTURE // ... ]`, `Featured Projects` title, category filter bar (`ALL`, `Fullstack`, `AI / ML`, `Cybersecurity`, `Systems`, `Infrastructure`), and desktop Prev/Next arrow controls.
   - **Desktop (`>= 1024px`)**: Sticky `h-[100dvh]` section with height `max(150, totalCards * 52)vh`. Cards (`w-[min(84vw,1000px)]`) slide horizontally in a tight `16–20px` gap 3D coverflow track centered on the active project, paired with bottom `STREAM:` progress bar, `%` readout, and interactive jump dots.
   - **Mobile/Tablet (`< 1024px`)**: Unclipped vertical card stack (`gap-4 sm:gap-5`) with scroll-driven perspective focus, top highlight bar, and image parallax.
   - **Card Anatomy**:
     - Header: category/subtitle badge, language badge with color dot, active `● FOCUS` indicator, GitHub stars, revision date, `#01 / NN` tabular index.
     - Body (`lg:grid-cols-12`): 7-col left (title, `Architectural Specifications` inset box, `TECHNICAL_PRIMITIVES` tag list) + 5-col right (`160–176px` cover image with `TELEMETRY VERIFIED` overlay tag + 2×2 metrics grid: `THROUGHPUT`, `LATENCY`, `UPTIME`, `NODES`).
     - Footer: pulsing dot label + `Source Code` (outlined) and `Live Deployment` (solid `#dfff00`) actions.

6. **Section 03 — `NewsletterSection` (`#section-newsletter`)**
   - `#141616` ground with `#dfff00/20` top border, max-width `1200px` centered glass card (`p-6 sm:p-12 md:p-16`).
   - Scroll-driven top gradient trace, parallax dual-color corner glows, bottom-left acid-volt L-bracket.
   - 2-column grid (`lg:grid-cols-12`): left dispatch pitch + `ACTIVE_NODES` subscriber badge; right form with optional Name, required Email (trailing icon), inline status toast, and full-width `#dfff00` `Subscribe Now` button.

7. **Footer — `Footer`**
   - `#0d0f0f` ground, `2px` scroll-animated top gradient trace, subtle `MatrixBackground`.
   - 4-column grid: 2-col brand bio (`Jeet Patel // jeetpatel`), `Directory` scroll buttons, `Network` external links with `lucide-react` icons (GitHub, LinkedIn, Instagram, Mail).
   - Legal bar with copyright + clickable protocol modals (`Privacy_Protocol`, `Terms_of_Service`, `Source_Code_Policy`) opening a centered `glass-panel` dialog.

8. **Modals & Overlays**
   - **`ContactModal`**: Centered `max-w-lg` dark dialog (`bg-[#121414]`, `border-[#dfff00]/40`, `bg-black/80 backdrop-blur-md`) with Name, Email, Message textarea, `#dfff00` send button, and 2-second confirmation state.
   - **Fullscreen 3D Stage**: Fixed `inset-0 bg-[#0a0c0c]` wrapper with `#121414/90` header bar and full-viewport `KineticDesktop3D` with zoom enabled.

---

## 6. Motion & Scroll Choreography

All scroll-linked animations run directly on DOM refs inside `requestAnimationFrame` loops (avoiding React re-renders per frame) and use pure helpers from `src/utils/math.ts` (`clamp`, `lerp`, `easeInOutCubic`, `smootherstep`, `calculateScrollProgress`, `smoothDampWithSpeedLimit`):

- **Hero 3D Dive**: `smoothDampWithSpeedLimit(current, target, 8.0, 0.75, dt)` prevents jarring camera jumps on fast wheel/scrollbar drags; Three.js camera lerps with `easeInOutCubic` from room overview `(2.4, 1.7, 2.2)` to center monitor `(0.0, 1.35, -0.10)`.
- **Matrix Parallax**: Background `.bg-grid` translates vertically (`±44px`) while ambient `#dfff00` and `#00f0ff` orbs counter-drift and subtly scale.
- **Ticker Velocity Physics**: Scroll velocity feeds damped horizontal phase shift (`-dy * 0.22`), `skewX` (`±8deg`), and sheen opacity boost.
- **Expertise Cards**: Focus computed from distance to `48%` viewport height via `smootherstep`. Animates `scale` (`0.89→1`), `rotateX` (`±12deg`), alternating `rotateY` (`±5deg`) and `translateX` (`±28px`), velocity-driven `skewY` (`±3.2deg`), sweeping diagonal sheen, inner layer depth parallax (tag/title/subtitle/desc), plus mouse-only micro-tilt (`±6deg Y / ±5deg X`) and cursor spotlight.
- **Projects Coverflow**: Exponentially damped horizontal track (`1 - exp(-15 * dt)`) with velocity lean (`skewX ±3.2deg`, `rotateY ±18deg`), `translateZ` depth dropoff (`-75px`), image parallax (`±38px`), metric counter-shift (`±18px`), specular sheen, and desktop hover micro-tilt.
- **Newsletter & Footer**: Perspective `rotateX` reveal (`8deg`/`7deg` → `0deg`), staggered column/field entrance, expanding top gradient trace (`scaleX`), and parallax corner glows.
- **Reduced Motion**: Every scroll-driven module (`KineticDesktop3D`, `MatrixBackground`, `TickerBar`, `ExpertiseFieldsSection`, `ProjectsSection`, `NewsletterSection`, `Footer`) checks `prefers-reduced-motion: reduce` and disables transforms/velocity effects in favor of static high-opacity layouts.

---

## 7. 3D Design Language

### `KineticDesktop3D` (Hero Battlestation Sanctuary)
- **Scene Mood**: Dark cozy architectural studio (`background: #06080b`, `FogExp2` density `0.025`), ACES Filmic tone mapping (`exposure: 1.0`), `RoomEnvironment` PBR reflections, soft shadows (`PCFSoftShadowMap`, disabled on software WebGL).
- **Lighting Rig**: Cool-slate hemisphere light (`#7890a8` / `#1e2228`), warm key directional light (`#fff7ea`), soft warm desk fill (`#ffecd1`), cool cyan rear monitor halo & PC rig glow (`#38bdf8`), warm overhead lightbar spotlight (`#fff7e6`).
- **Environment Elements**: Tech-tile floor + geometric coder rug with `#dfff00` border, panoramic observation window revealing a celestial cosmos & rotating moon, left wall credenza/espresso bar/mini cooler/floating bookshelves/VR headset/Monstera plant/corner lamp, right wall hardware lab pegboard & neon sign (`BUILD // BREACH // DEPLOY`), triple animated self-luminous monitors (updated at 10 FPS to avoid upload stutters), flanking speakers, glass-panel PC rig with spinning fans, desk accessories with animated coffee steam particles, ergonomic task chair, and ambient `#dfff00` dust particles.
- **Performance Guardrails**: `IntersectionObserver` pauses the WebGL render loop when scrolled off-screen; detects software WebGL (SwiftShader/llvmpipe) to disable AA/shadows/damping and lock pixel ratio to `1`; responsive FOV and camera distance adapt automatically on portrait/mobile aspect ratios.

### `FloatingBot` (Fides Drone Companion)
- **Geometry**: Matte dark metallic sphere core (`#181c20`), side cylinder thrusters (`#202428`), cyan-tipped antenna (`#38bdf8`), canvas-textured CRT visor (`#0a0d0e` with `#00e5ff` scanlines/frame and `#dfff00` JetBrains Mono expressions), and dual counter-rotating torus rings (`#dfff00` and `#00e5ff`).
- **Behavior**: Subtle vertical sine hover, damped cursor-tracking rotation & eye offset, full Z-axis spin burst on click.

---

## 8. Component Tokens & Interaction Patterns

- **Primary Button**: `bg-[#dfff00] text-[#121414] font-technical uppercase font-bold/black tracking-widest rounded-sm`, hover `brightness-105`/`110`, press `active:scale-95`.
- **Secondary / Ghost Button**: `border border-white/20` (or `border-[#dfff00]/70`) with `#dfff00` or `#ffffff` text, hover brightens border to `#dfff00` or fills `bg-[#dfff00]/10`.
- **Active Filter / Domain Tab**: Flips from `bg-[#161818]`/`#1a1c1c` mute text to `bg-[#dfff00] text-[#121414] font-bold`.
- **Form Inputs**: `bg-[#181a1a] border border-white/10 focus:border-[#dfff00] text-white font-technical text-[13px] rounded-sm outline-none`.
- **Active Card Elevation**: Transitions from `border-white/10 bg-[#101212]/75` to `border-[#dfff00] bg-[#141616]/95 ring-1 ring-[#dfff00]/40 shadow-[0_20px_50px_rgba(0,0,0,0.55)]`.
- **Keyboard Shortcuts**:
  - `ArrowDown` / `PageDown` / `Space` (at hero top): smoothly zooms into portfolio screen.
  - `ArrowUp` / `PageUp` (at hero top): resets back to 3D overview.
  - `Escape`: closes Navigation Matrix overlay and Fides chat drawer.
  - `Ctrl/Cmd + Shift + A` or `Alt + A` (or `#admin` / `?admin`): toggles Admin Panel mode.

---

## 9. Responsive Breakpoints

- **Mobile (`< 640px`)**: Compact floating header padding (`p-4`), top-left hero HUD (`pt-24`) avoiding 3D desk overlap, portrait-adapted 3D camera FOV/distance, quick-jump domain buttons, full-height unclipped vertical project cards, full-width Fides chat drawer (`calc(100vw - 1.5rem)`).
- **Tablet (`640px–1023px`)**: Expanded fluid typography, vertical progress rail appears at `md` (`768px`), project showcase remains vertical unclipped stack with scroll perspective.
- **Desktop (`>= 1024px`)**: Fullscreen horizontal 3D coverflow project showcase, mouse-only micro-tilt and cursor spotlights, centered hero HUD, full progress bar + jump dots + Prev/Next arrows.
