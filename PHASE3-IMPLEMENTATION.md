# Phase 3 implementation and release status

The existing MATHVERSE application now registers 80 experiment routes across 10 studios with 480 factory presets. The release candidate includes the following Phase 3 work.

- **Chaos Explorer** adds RK4 Lorenz, Rössler and double-pendulum models, the Clifford recurrence, logistic cobweb and bifurcation views, the seeded Chaos Game, Game of Life with RLE import and export, and Langton’s Ant with sparse cells. Phase, energy, density and return plots use calculated values.
- **Advanced 3D Geometry** adds parameterized Möbius and Klein surfaces, multi-component torus links, all five Platonic solids, six-plane tesseract rotation, supershapes, a marching-tetrahedra gyroid and spatial Lissajous curves. Three.js renders the procedural mesh and Canvas projects the same mathematical data when WebGL is unavailable.
- **Formula Lab** ships 35 templates covering all ten requested model families. A bounded parser evaluates only mathematics, and a worker cancels obsolete requests and terminates over-budget calculations.
- **Art Studio and Animation Studio** support editable mathematical layers, seeded presets, blend modes, local saving, keyframes and recording. The Gallery lists saved artwork and experiment creations.
- **Learning and presentation** include a catalogue of 160 formula and parameter checks, with locally saved completions and hints, plus experiment annotations, enlarged projection controls, and parameter links.
- **Release infrastructure** includes same-origin static route rendering, an origin-configurable sitemap and metadata, an offline cache status and repair procedure, and local backup, restoration and data removal. The production bundle uses a lazy-loaded 3D renderer and formula worker.

## Acceptance still open

- **Model-specific depth.** Platonic solids show topology, separation, dual edges, and spheres. Animated unfolding nets, print-ready thickness generation, more accurate section views, and complete object and vertex selection remain open. Not all allowable spatial Lissajous settings form knots. The app reports closure, and export documentation notes self-intersection and manifold limits.
- **Studio tools.** The 3D materials are procedural and illuminated. A standalone bloom pipeline, depth of field, full environment reflections, adaptive frame-time scaling, separate track camera axes, and all professional export profiles remain open. Formula Lab has a mathematical editor, function picker, and parameter controls. Inline syntax coloring and full caret-driven autocomplete remain open.
- **Education.** The challenge bank contains two checks per experiment, built around formula identification and reproducing a real preset parameter. Broader prediction and construction exercises and a comprehensive author-written misconception and application entry for every experiment remain open.
- **Earlier phases.** The Phase 1 and Phase 2 reports still list deeper controls such as selectable collision responses, GPU-instanced nature meshes, kaleidoscope image inputs, comparison difference maps, and repeat-tile-cropped exports.
- **Browser and hosting.** Local production and offline behavior are exercised in Chromium. A hosted deployment, complete Firefox, Safari and device-hardware matrices, and exhaustive rendering and import/export workflows for all 80 experiments remain open. Representative Firefox and WebKit smoke checks passed. When deploying publicly, set the intended HTTPS origin for absolute canonical, sitemap and social metadata.

For algorithms, controls and per-experiment coverage, see [Experiment coverage](EXPERIMENT-COVERAGE.md). For setup, syntax and deployment instructions, see [README](README.md).
## Verified release checks

- The production build completed and generated 99 static route pages. The production dependency audit reported zero known vulnerabilities at verification time.
- All 21 mathematical regression tests and all 25 Chromium browser tests passed. Chromium opened all 80 direct experiment routes offline and checked rendered canvas pixels, preset controls, and formula output.
- Six representative routes passed in Chromium, Firefox, and Playwright WebKit. This smoke test did not exercise every export codec or a native Safari installation.
- Desktop and phone screenshots captured the new experiment and creative workspaces. Layout checks include 320 × 568, 360 × 800, 390 × 844, 430 × 932, 768 × 1024, 1024 × 768, 1366 × 768, 1440 × 900, 1920 × 1080 and 2560 × 1080.
- A short headless Chromium playback sample at 1366 × 768 measured a median browser animation-frame interval of 16.7 ms for Lorenz and 33.3 ms for the WebGL Möbius strip. The respective 95th percentiles were 16.7 ms and 33.4 ms. These are frame callback measurements from this machine.
