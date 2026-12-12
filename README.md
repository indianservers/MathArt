# MATHVERSE

**The Hidden Beauty of Mathematics**  
Explore. Experiment. Create. Discover.

MATHVERSE is a local-first browser studio for interactive mathematics and generative art. The registry contains **90 experiments**, **10 studios** and **540 factory presets**. Formula Lab includes 35 editable templates. The challenge catalogue offers 180 checks.

## Run locally

Use Node.js 22.13 or later.

```powershell
npm ci
npm run dev
```

For the installable production build and local preview:

```powershell
npm run build
npm run preview
```

Open the Vite address. The installable app works offline after **Settings → Offline and installation** confirms the production cache. Development mode serves uncached source files.

## Studios and creative tools

See the [complete experiment list and coverage](EXPERIMENT-COVERAGE.md) for the 80 named models and their parameter, rendering, preset, and export information.

| Studio | Route |
| --- | --- |
| Planetary Studio | `/planetary` |
| Mathematical Curves | `/curves` |
| Spirograph Studio | `/spirograph` |
| Fractal Universe | `/fractals` |
| Mathematics in Nature | `/nature` |
| Number Theory Visualizer | `/number-theory` |
| Waves & Sound Lab | `/waves` |
| Symmetry & Tessellation Studio | `/symmetry` |
| Chaos Explorer | `/chaos` |
| Advanced 3D Geometry | `/geometry-3d` |

- **Formula Lab** at `/formula-lab` evaluates expressions locally. It draws Cartesian and polar graphs, parametric curves and surfaces, implicit contours and surfaces, maps, and ODE trajectories. Valid projects can be added to Art Studio.
- **Art Studio** at `/art-studio` combines mathematical experiments, saved configurations and formulas in an eight-layer composition. Seeded styles select real mathematical presets.
- **Animation Studio** at `/animation-studio` uses the same composition with keyframes for layer transforms and numerical parameters. Choose a playback duration and frame rate to export WebM in a compatible browser.
- **Challenges**, **Learning Centre**, **Gallery**, **My Creations**, **Collections** and **Favorites** are local libraries and learning tools. Use **Ctrl+K** or **Cmd+K** for search. Prefix a query with **>** to show workspace commands.
- Select **Present** inside an experiment for a classroom view. **P** opens or closes it. **Space** toggles playback, and the arrows step the timeline. Add a temporary annotation or share the parameters through **Share**.

## Formula Lab syntax

Use `+`, `-`, `*`, `/`, `%`, `^`, parentheses, and decimal or scientific-notation constants. Multiplication may be implicit in expressions such as `2x`. Function arguments use commas. Enter radians when using trigonometry.

- Constants include `pi`, `π`, and `e`.
- Variables include `x`, `y`, `z`, `t`, `u`, `v`, `theta`, `θ`, and `n`. Other short identifiers become numerical parameters.
- Enabled functions are `sin`, `cos`, `tan`, `asin`, `acos`, `atan`, `atan2`, `sqrt`, `abs`, `exp`, `log`, `floor`, `ceil`, `min`, `max`, `pow`, `mod`, `sign`, `sinh`, `cosh`, and `tanh`.
- For an implicit model, enter an expression whose zero set is the desired shape, such as `x^2+y^2-1`. For a map or ODE, enter the next-state coordinates or derivatives in separate equation tabs.
- The parser and worker bound token count, nesting, grid resolution, trajectory length, and execution time. Non-finite samples are omitted or terminate the trajectory with a message.

## Export and local data

- **PNG and JSON** are available for experiment artwork. Vector-compatible workspaces also support SVG and transparent PNG. Later studios provide CSV geometry, relevant sound experiments support WAV, and Game of Life supports RLE.
- **GLB, glTF, OBJ, and STL** expose mathematical mesh geometry in supported 3D modes. Open and self-intersecting surfaces may require repair or thickness before 3D printing.
- **WebM** uses browser canvas capture and encoding. The dedicated Animation Studio caps capture at a 1920 × 1080 bounding box and provides duration, frame rate, encoding quality, progress and cancel controls.
- Experiment creations use IndexedDB. Preferences, local artwork drafts, lessons and other small settings use local storage. Use **Settings → Local data** to download a backup or restore one. Clearing browser site data removes local records.

## Architecture

| Module | Responsibility |
| --- | --- |
| `src/registry.ts`, phase registries | Studio and experiment metadata, routes, control schemas and presets |
| `src/math.ts`, `src/phase2/`, `src/phase3/` | Numerical models, computational geometry, procedural meshes and formula parsing |
| `src/render.ts`, `src/fractals.ts`, field shaders | Canvas and WebGL rendering, composition, quality profiles and numerical fallbacks |
| `src/phase3/three-view.ts` | Lazy-loaded Three.js renderer, camera and mesh files |
| `src/phase3/formula.worker.ts` | Isolated, cancellable Formula Lab calculations |
| `src/workspace.tsx`, `src/main.tsx` | Shared workspaces, navigation, search, lessons and presentation |
| `src/storage.ts`, `src/phase3/data-settings.tsx` | Versioned validation, browser storage and backup |
| `scripts/prerender.mjs`, `scripts/precache.mjs` | Static route HTML, metadata, sitemap and versioned offline assets |

The application uses React, TypeScript, Vite, KaTeX, Canvas, WebGL and Three.js. Core algorithms are local and require no account, API or database server.

## Static deployment

Set `MATHVERSE_ORIGIN` to the final HTTPS origin so the build publishes absolute canonical URLs, Open Graph image URLs and sitemap entries.

```powershell
$env:MATHVERSE_ORIGIN = 'https://your-mathverse-domain.example'
npm ci
npm run build
```

Publish `dist`. Netlify and Cloudflare Pages can use the included fallback redirect. Vercel can use the included configuration. Standard hosting should serve directory index files for prerendered routes and fall back to the root `index.html` for app-only URLs. GitHub Pages can host the output at a custom domain or origin root. Repository subpath hosting requires base-path changes to assets, navigation and service-worker scope.

The build includes sitemap, robots policy, local icons, social preview and install manifest. Chrome and Edge offer PWA installation on supported configurations. Safari and other engines can differ in WebGL, fullscreen and encoder support. Scientific mode and smaller simulation sample counts reduce work on slower devices.

## Verify and regenerate coverage

```powershell
npm test
npm run build
npx playwright install chromium
npm run test:browser
node --experimental-strip-types scripts/coverage.mjs
```

See the [Phase 3 release report](PHASE3-IMPLEMENTATION.md), [Phase 2 report](PHASE2-IMPLEMENTATION.md) and [Phase 1 report](IMPLEMENTATION.md) for verified behavior and unresolved acceptance items.

**Powered by Indian Servers & AIMER Society**

