# Pastel Drink Studio

An interactive real-time 3D pastel gouache and cold-press watercolor drink-mixing atelier crafted with Three.js, custom WebGL2 / GLSL ES 3.00 shaders, and synthesized Web Audio.

**[Play Live Demo →](https://cl0ud-99.github.io/pastel-drink-studio/)**

![Pastel Drink Studio preview](docs/preview.png)

---

## Highlights

- **Real-Time Painterly Render Pipeline**: Multi-pass WebGL2 / GLSL ES 3.00 renderer featuring dual-scale RGB structure-tensor Halo Edge Tangent Flow (ETF), Voronoi cell-snapped gouache brush dabs, similarity-gated painterly smear, perpendicular edge-crossing circular stipple color-swap, 9-level organic pastel dither, motion-only orbit afterimage trails, and deckled watercolor borders.
- **Crystal Glass Transmission, Droplets & Sparkle Halo**: World-space biplanar Interleaved Gradient Noise (`biplanarIGN`) glass refraction with thin-film rim iridescence, meandering chilled condensation droplet trails, tight-meniscus Snell liquid refraction, and soft twinkling halo sparkles around the cup.
- **10 Signature Drinks × 10 Unique Glass Silhouettes**: Layered drinks across 10 procedurally revolved cups with varied wall and base thicknesses — from lightweight dessert cups (`bulky`, `deli`) and delicate thin crystal (`coupe`, `chalice`, `tulip`) to medium blown/faceted glass (`bubble`, `goblet`) and heavy thick glassware (`square`, `ribbed`, `jar`).
- **Fluid Blending & 3-Tier Buoyancy Physics**:
  - **8 Pourable Liquid Bases**: Creamy milks, teas, caramel latte, and sparkling low-ABV cocktails with density-sorted stratification, passive watercolor diffusion, and hue-preserving shake/stir fusion.
  - **14 Hand-Painted Toppings**: Realistic weight tiers (sinkers like pudding/taro/boba/shiratama, neutral suspenders like jelly/kiwi/citrus, surface floaters like ice/mint/lemon, plus dynamic CO₂ fizzing popping candy), anti-tower PBD packing up to 100 pieces, and volume-preserving Q-elastic squash-and-stretch.
- **Tactile Atelier Tools & Unified Q-Bouncy Swaps**:
  - Interactive **3D frosted-glass stirring rod** that stirs marble vortex swirls and swirls submerged toppings.
  - Sparkle micro-bubbles rising continuously inside carbonated drinks.
  - Unified **Q-elastic push-out cup swap** animation whenever clearing, changing cup shapes, or switching presets.
- **Procedural Café BGM & ASMR Audio Engine**: Zero external audio files — custom Web Audio synthesizer combining warm Rhodes chords, music-box bells, dual-band pour streams + water droplets, glass clinks, popping candy crackles, and ceramic/glass bumps behind a soft dynamics compressor.
- **Textless Gouache UI & Watercolor Postcard Export**: Responsive wide desktop and compact portrait/mobile layouts, local study collection saving (`localStorage`), and `1080×1320` cold-press cotton-paper PNG postcard downloads.

---

## Signature Presets

| Preset | Cup Silhouette | Color & Flavor Palette |
| --- | --- | --- |
| **Cherry Cloud Jelly** | `deli` | Strawberry milk & peach oolong over sky-blue backdrop |
| **Kiwi Mint Jelly** | `bulky` | Custard & kiwi jelly layers over mint-teal wash |
| **Twilight Sunset Parfait** | `tulip` | Plum wine & violet fizz in fluted crystal glass |
| **Matcha Pudding Jar** | `jar` | Caramel latte & Uji matcha with pudding, boba, and shiratama |
| **Sea Salt Blue Lagoon** | `square` | Rounded-square crystal glass with sparkling sea-salt soda, mojito & popping candy |
| **Amber Citrus Fizz** | `coupe` | Warm amber & peach-citrus layered coupe |
| **Caramel Tiramisu Rib** | `ribbed` | Thick ribbed tumbler with coffee latte, custard, and boba |
| **Aurora Nebula Goblet** | `goblet` | Deep indigo, electric orchid & aurora cyan crystal goblet |
| **Dragonfruit Bubble** | `bubble` | Mango nectar, ruby dragonfruit & coconut cream double-bulb glass |
| **Blood Orange Chalice** | `chalice` | Vermilion blood orange, tangerine & yuzu scalloped lotus bowl |

---

## Controls

- **Pour Base**: Quick-click a paint swatch for a small splash; press and hold for a continuous stream.
- **Add Toppings**: Quick-click or press and hold any topping icon; tap `•••` to expand all 14 toppings.
- **Cup Swap / Stir / Shake / Clear**: Bottom-right tool strip switches glass shape (`bulky` / `deli` / `tulip` / `jar` / `square`...), toggles the 3D stirring rod, shakes the cup (`S`), or triggers a Q-bouncy clear swap (`R`).
- **Drag & Orbit**: Drag directly on the cup to slide & slosh the drink (or trace circles in Stir Mode); drag outside the cup to orbit the camera; scroll to zoom.
- **Top-Right Utilities**: Toggle café BGM & ASMR audio, export a `1080×1320` watercolor postcard PNG, or open the cover studio preview. Press `D` to open the live PostFX tuning panel.

---

## Tech Stack & Local Development

- **3D & Shaders**: Three.js (`^0.187.0`), WebGL2, GLSL ES 3.00
- **Audio**: Pure Web Audio API synthesis (`SoundEngine`)
- **Build Tool**: Vite (`^8.4.0`)

```bash
npm install
npm run dev
```

Build for production:

```bash
npm run build
```
