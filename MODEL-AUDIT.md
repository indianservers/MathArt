# Math and physics audit

The page-by-page audit below covers the 72 experiments outside Planetary Studio. The boundary and mixed playback sweeps cover the full 90-experiment catalog. Numerical curves use finite samples. Raster fields, numerical integrators and meshes also have the limits noted below.

## Mixed settings throughout playback

The playback matrix generates eight opposing-endpoint settings and sixteen reproducible random settings per page. Half the seeds use the slider grid, and half use in-range numeric input values. Each of the 2,160 configurations is checked at ten times from 0 to 1, then revisited at 0.31. The browser renders all 23,760 frames and checks the revisited frame against its original pixels. A separate CPU run covers the raster configurations. The numerical tests check finite geometry, equation-specific invariants, and repeatable geometry after seeking backward. This is sampled coverage of the parameter space and timeline.

| Model | Playback finding and fix |
| --- | --- |
| Gravity assist | Uniform steps in true anomaly gave the wrong time of flight. The trace now solves the hyperbolic Kepler equation at each elapsed time. A finite-difference regression checks conservation of swept area. |
| Lagrange contours | The contour potential and trajectory force disagreed inside the softened core. They now use the same potential derivative. The integrator controls its local error and reports Jacobi drift. |
| Tidal locking, eclipse and Venus transits | The tidal spin ratio uses signed angular speeds. The eclipse model handles tangent and zero-radius shadow contacts. The transit now uses projected separation, preserves the contact threshold in the compressed diagram and aligns Earth and Venus at conjunction in the 3D view. |
| Exoplanet light curves and asteroid resonances | The overlap calculation stays within its exact contact bounds, and the brightness tick uses the same scale as the plotted light curve. The resonance markers include the mass correction used in Jupiter's simulated orbital period. |
| Progressive curves | The first playback frame no longer draws a future segment. Rolling circles, the epicycle, cycloid and Fourier reconstructions use the equation to place the current endpoint of the trace. |
| Parameter animation and seeking | Morphs keep discrete model controls on their slider grids. Typed and imported values stay integral for count and index fields. The Julia animation stays within its parameter bounds, and paused seeking uses geometry at the selected time. |
| Discrete dynamics | Clifford, chaos-game and logistic step counts follow the playback timeline. The modular clock starts at its initial residue. Life's displayed and exported rules use the neighbor counts actually applied. |

## Follow-up mixed playback sweep

Across all 90 pages, the follow-up checked 720 mixed endpoint configurations and 1,440 new seeded configurations. Chromium rendered 25,920 frames across eleven timeline checkpoints and a backward seek to 42% in each configuration. The CPU raster fallback rendered another 2,352 frames. The numerical checks compared geometry and model-specific invariants at sampled times. All 62 tests in the full numerical suite passed, including the preset and endpoint matrix with 13,996 parameter cases and 28,982 time samples.

| Model | Follow-up fix |
| --- | --- |
| Seashell | Rotate the elliptical aperture in its radial–vertical plane, sample the ribs along the coil, and end the surface at the exact playback position. |
| Asteroid Belt Resonance Gaps | Report survivors outside the histogram range separately. With Jupiter disabled, preserve the initial semimajor-axis distribution. |
| Gyroid | Refine the grid to at least eight cells per wavelength when high frequency and a wide domain exceed the requested resolution. |

## Repeat mixed playback sweep

The repeat sweep used fresh mixed endpoint patterns and random seeds for all 90 pages. It covered 2,160 configurations, with twelve playback checkpoints and a backward seek to 61.8% for each. Chromium rendered 28,080 frames and the CPU raster fallback rendered another 2,678.

| Model | Repeat sweep fix |
| --- | --- |
| Logistic Map | The Lyapunov estimate uses one derivative per completed iteration and starts from the same iterate as the view. The initial frame shows that no estimate is available yet. |
| Conway’s Game of Life | The displayed equation uses the selectable birth and survival sets. |
| Langton’s Ant | The equation describes the selected multistate turn rule, and the movement trail begins at the initial position. |

## Denser mixed playback sweep

The sweep tested all 90 pages with 1,080 mixed endpoint cases and 1,440 fresh seeded cases. Each case used twenty checkpoints from 0% to 100% and revisited 54.3% after reaching the end. Chromium rendered 52,920 frames, and the CPU raster fallback rendered 4,998 more.

| Model | Playback check and fix |
| --- | --- |
| Wave Superposition | The spatial section and the start of the temporal window use the same model time. The equation checks evaluate the sum independently in both views. |
| Wave Interference | The explanation states how elapsed playback maps to model time. The sampled signed displacement is checked against the traveling-wave sum. |
| 3D Lissajous Curves | Both renderers place the marker at the equation’s current point, and the tube shows complete mesh segments up to that time. Sampling uses at least sixteen segments per cycle at the highest displayed frequency. |

## Playback sweep at 29 checkpoints

The catalog had 91 pages for this sweep. It covered the original 90 pages and Earth–Moon Orbital Stitching, with 12 mixed endpoint cases and 16 fresh seeded cases per page. Each case used 29 checkpoints and a backward seek to 58.6%. Chromium rendered 76,440 frames, plus 7,020 on the CPU raster fallback path.

| Model | Playback check and fix |
| --- | --- |
| Torus Knot & Link | All components now reveal the same fraction of their tubes. The markers use the exact centerline equations and each mesh resolves the fastest winding. |
| Earth–Moon Orbital Stitching | Independently checked the moving bodies and sampled chord endpoints in both camera views. Dense settings now report the spacing between displayed chords. |
| Beat Frequency | Checked the sampled displacement and both envelope bounds against independent sums of the two oscillators. |

## Playback sweep at 35 checkpoints

All 91 pages used 1,092 mixed endpoint cases and 1,456 new seeded cases. Each case used 35 checkpoints and a backward seek to 61.7%. Chromium rendered 91,728 frames, plus 8,460 on the CPU raster fallback path.

| Model | Playback check and fix |
| --- | --- |
| The Analemma | Tick positions and labels use the same scale as the solar marker. Independent checks recover the equation of time and solar declination from the plotted point. |
| Eclipse Shadow Lab | The orbital node line reaches the lunar orbit at the selected distance. The displayed model now gives the shadow radii it uses, and the numerical checks verify the shadow classification and projected node endpoints. |
| Precessing Orbit Rosettes | Checked the current marker and trace endpoint against the rotating polar equation, including backward precession and the projected camera view. |
| Planetary Curve Stitching and Multi-Planet Mandala | Extended the orbital checks to the new Moon selector. The Mandala equation now includes the Moon’s Earth-relative term. Stitch endpoints are checked in the selected frame at their actual sample times. |

## Presets and control limits across the catalog

The numerical matrix includes every preset and default. Starting from each configuration, it tests both endpoints of each numeric model control and every value of each selector, changing one control at a time. It also tests combined minima and maxima with selectors fixed and with selectors included. The original 80 pages account for 480 presets, 12,682 parameter cases and 26,244 timeline samples. The ten new planetary pages bring the totals to 90 pages, 540 presets, 13,254 parameter cases and 27,498 timeline samples. High-risk mixed extremes get regression checks of their own. The matrix does not enumerate every possible simultaneous combination.

The browser matrix renders every preset, verifies the browser range input can reach both numeric endpoints, and exercises the renderer at the default-based endpoints and combined extremes. Raster pages also cross presets with the endpoints on both the normal and CPU fallback paths. These checks supplement the equation checks and the all-route browser smoke test.

| Model | Boundary finding and fix |
| --- | --- |
| Binary and three-body gravity | Close, massive bodies could gain spurious energy at a fixed large step. Velocity Verlet now adapts to the local motion while retaining the chosen maximum step. The most expensive close encounters stop at a reported integration work limit. |
| Lorenz, Rössler and double pendulum | Step doubling now checks the local error between displayed RK4 samples. Short undamped rods previously lost energy or stopped prematurely at the maximum requested step. The timeline distinguishes requested time from the computed trace. |
| Rolling-circle curves | Small rolling radii and large fixed radii could leave too few vertices per pen revolution. Sampling now increases with the angular-rate ratio. |
| Barnsley fern | Expansive transforms can leave the plotting range. The trace now ends at the cutoff instead of restarting the affine sequence at the origin. |
| Mandelbulb | The CPU distance estimate and shader now both evaluate the radius after the final supported iterate, including at the maximum iteration setting. |
| Clifford map | Setting both initial coordinates to zero now starts exactly at zero. A separate seeded mode starts near the origin. |
| Langton's Ant | The browser step slider now reaches exactly 50,000 steps as well as one step. |
| Hyperbolic tiling | Extreme admissible tilings state their reached reflection depth and whether the tile cap was reached. Inadmissible pairs are identified by the model. |
| Möbius strip and swept tubes | The untwisted zero-inner-radius case is triangulated as a disk. Tube rings retain their radius at stationary points of the centerline. |
| Gyroid | The view identifies a sampled domain with no level-set crossing, which can occur at extreme levels on a small domain. |

The numerical checks run with `npm test`. The renderer-specific matrix runs with `npm run test:browser -- tests/model-render-matrix.spec.ts`.

## Mathematical Curves

| Page | Check and outcome |
| --- | --- |
| `rose-curves` | Checked sine and cosine radial modes, signed radii and integer petal parity. Fractional frequencies use a four-turn trace. |
| `maurer-rose` | Checked that consecutive endpoints use parameter increments of d degrees and that the underlying continuous guide uses the same radial equation. |
| `butterfly-curve` | Corrected the fifth-power term for the cosine-form Fay parameterization. The displayed equation now includes the angular rotation, and the sample count equals the control value. |
| `lissajous` | Checked each axis amplitude, integer frequency and the phase offset on the x oscillator. The sampled 2π interval closes for all offered frequencies. |
| `harmonograph` | Checked the four independent angular frequencies, phases and exponential decay factors. The equation now gives the two axes independent damping coefficients. |
| `cardioid` | Corrected the lesson to place the cusp at the origin for every orientation. The phase rotates the symmetry axis. |
| `limacon` | Checked the signed-radius geometry against the convex, dimpled, cusp and inner-loop regimes for positive coefficients. |
| `lemniscate` | Checked that both real polar intervals are traced separately, with the selected orientation applied to both lobes. |

## Spirograph Studio

| Page | Check and outcome |
| --- | --- |
| `hypotrochoid` | Checked the center radius R − r and opposite rotation of the offset. Corrected preset lobe counts. |
| `epitrochoid` | Checked the center radius R + r and the signed offset term. Corrected preset lobe counts. |
| `hypocycloid` | Checked that the offset equals r, the astroid setting uses R/r = 4, and the pen speed vanishes at contact. |
| `epicycloid` | Checked rim contact, zero pen speed there and correspondence between integer radius ratios and cusp counts. |
| `cycloid` | Checked that the hub advances by r times the angle and the pen offset determines cusps and horizontal reversal. |
| `super-spirograph` | Checked signed angular frequencies, phase and vector addition. Hiding a circle guide leaves its vector in the sum. |
| `fourier-epicycles` | Fixed the chain to include every selected nonconstant coefficient. Its tip now agrees with the reconstructed curve even when a coefficient is small. |
| `draw-with-circles` | Checked closed-loop distance resampling and signed DFT frequencies. The circle chain now uses the same terms as the reconstructed stroke. |

## Fractal Universe

| Page | Check and outcome |
| --- | --- |
| `mandelbrot` | Unified the CPU recurrence and orbit probe. Both renderers now test strict escape and include escape on the last permitted iterate. |
| `julia` | Checked that the pixel is z₀ and the complex constant is fixed. Applied the same escape tests as Mandelbrot. |
| `sierpinski` | Checked the three half-scale copies, count 3ⁿ, retained area and limiting dimension. |
| `koch` | Checked outward additions, segment and perimeter factors, and the actual polygon area against the stated area formula. |
| `barnsley-fern` | Checked the four affine maps and their selection probabilities. Edited maps can leave the stock fern regime, and the renderer resets out-of-range iterates. |
| `fractal-tree` | Checked geometric length and angle recursion. Enforced the rendering cap and exposed when it truncates the tree. |
| `dragon-curve` | Checked the reversed and flipped turn sequence, an initial right turn in Cartesian coordinates, and the segment count. |
| `mandelbulb` | Aligned the CPU and shader ray-march thresholds and limits. Explained the first iterate and the finite distance estimate. |

## Nature and growth

| Page | Check and outcome |
| --- | --- |
| `fibonacci` | Checked that adjacent circular arcs meet in trace order. Documented the starting rectangle for unequal seeds and included the first seed in the sequence readout. |
| `golden-ratio` | Checked rectangle subdivision, golden triangle angles, pentagon diagonal ratio and the golden spiral. The readout now refers to the selected construction. |
| `phyllotaxis` | Checked the square-root radius, constant divergence and equal increments in disk area. Spiral-family overlays connect selected index steps. |
| `pinecone` | Aligned the axial equation with the centered tapered surface. The unwrapped mode uses angle modulo one turn. |
| `logarithmic-spiral` | Checked the exponential growth, multiplier per turn and quarter-turn factor of the golden setting. |
| `archimedean-spiral` | Expressed the radial law directly using the per-turn spacing control. Checked that each arm has the same increment. |
| `seashell` | Checked the shifted exponential centerline, rotated elliptical aperture, rib modulation and axial rise against the displayed coordinates. |
| `turing-patterns` | Checked the Gray–Scott update and periodic indexing on CPU and WebGL. The live simulation now honors the selected grid resolution on narrow screens. Documented discretization and clipping. |

## Number theory

| Page | Check and outcome |
| --- | --- |
| `modular-multiplication` | Checked integer rounding in residue mode, GCD, fixed points and directed cycles. Continuous mode uses fractional angular destinations. |
| `ulam-spiral` | Checked lattice walk, starting number and sieve. Renamed the background layer to nonprimes so it includes 1 accurately. |
| `pascal-triangle` | Checked addition modulo m, including the edge initialization, and exact binomial labels. |
| `sacks-spiral` | Checked equal-ray placement of squares and exact selection of quadratic values in the overlay. |
| `collatz` | Checked the parity recurrence, stopping at 1 and cycle omission in the reverse tree. Corrected chart lengths to count transitions. |
| `modular-clock` | Checked all four modular operations, residue normalization, fixed points and multiplicative invertibility. |
| `times-table-mandala` | Checked each layer's residue map, angular offset and integer multiplier during a sweep. |
| `polygon-string-art` | Checked edge interpolation and the four connector rules. Explained where the opposite-edge rule lands on odd-sided polygons. |

## Waves and sound

| Page | Check and outcome |
| --- | --- |
| `chladni` | Matched the live and reference equations to the square and circular approximations, blend, amplitude and oscillation. The audio setting is independent of this illustrative plate field. |
| `cymatics` | Checked radial and angular harmonics, damping and the clipping masks. Made the CPU and shader use the same angle at the origin. |
| `interference` | Checked signed superposition and equal-frequency terms in the mean square. Audio now uses the phase at the virtual listener at the origin. |
| `standing-waves` | Checked string nodes and traveling components. Added the square membrane's two-mode frequency to the equation, readout and audio. |
| `fourier-series` | Checked the real discrete projections, DC term, reconstruction and RMS error. The audio is a normalized rendering of the selected waveform. |
| `moire` | Checked the normalized blend and animated rotation. Fixed the shader's squared line profile for negative offsets. |
| `beat-frequency` | Fixed the waveform and envelope to use the same time and phase. Checked cancellation and the constant envelope at equal frequencies. |
| `superposition` | Aligned temporal and spatial sections with the equation. The spectrum now combines equal-frequency terms coherently. |

## Symmetry and tessellation

| Page | Check and outcome |
| --- | --- |
| `penrose` | Checked the golden-section subdivision of both Robinson triangle types and the rhombus view's shared-base edge removal. |
| `voronoi` | Checked nearest-site half-plane clipping and Lloyd's centroid update. The Delaunay overlay uses the corrected triangulation. |
| `delaunay` | Replaced the fixed-supertriangle method with Delaunator after reproducing missing triangles for nearly collinear sites. Added coverage for duplicate sites and removed the artificial circumcircle size cutoff. |
| `islamic-geometry` | Checked regular vertices and modular chords. Explained the effective step cap and when the chords form multiple cycles. |
| `kaleidoscope` | Fixed the mirror guides to be full axes separated by π/n and to turn with the reflected copies. |
| `regular-tiling` | Checked triangle, square and hexagon edge matching and vertex angle sums. The canvas shows a finite patch of each lattice. |
| `hyperbolic-tiling` | Checked admissible {p,q} pairs, orthogonal circle arcs, reflections and disk translation. The drawing is a finite reflection patch. |
| `truchet` | Checked seeded quarter-turns, shared tile ports and route traversal. Separated the two elbow paths within each tile. |

## Chaos Explorer

| Page | Check and outcome |
| --- | --- |
| `lorenz` | Checked the stated vector field and RK4 integration. Corrected the time-series horizontal coordinates to integration time. |
| `clifford` | Checked simultaneous trigonometric updates and the bounded plotting domain. The display omits the initial 30 iterates. |
| `rossler` | Checked all three derivatives and positive y = 0 crossings. The time-series coordinates now use integration time. |
| `double-pendulum` | Checked the coupled absolute-angle equations and energy. Added the damping term to the displayed equation and corrected the energy chart's time coordinates. |
| `logistic-map` | Checked the cobweb, fixed points, transient handling and log-slope Lyapunov estimate. The bifurcation view uses a finite parameter sweep. |
| `chaos-game` | Fixed the cyclic neighbor rules. The no-adjacent rule excludes both neighbors, including on a triangle, and the no-clockwise rule checks the correct neighbor. |
| `game-of-life` | Checked synchronous birth and survival with both boundary modes. RLE export trims trailing empty rows. Imported cells use the active rule controls. |
| `langtons-ant` | Checked state transitions and turn-then-move order. Normalized starting positions to the selected boundary and broke trails at wraparound seams. |

## Advanced 3D Geometry

| Page | Check and outcome |
| --- | --- |
| `mobius-strip` | Joined the seam with the correct parity. Verified one boundary component for odd half twists and two for even. |
| `klein-bottle` | Joined the periodic and reversed seams according to the immersion and showed the complete scaled coordinates. Verified no boundary and Euler characteristic zero for the full surface. |
| `torus-knot` | Showed the reduced windings and phase of each component in the equation. Checked the GCD count and joined each periodic tube's mesh seam. |
| `platonic-solids` | Checked the five vertex, edge and face counts and Euler characteristic. Dual centers come from the original solid. |
| `tesseract` | Checked norm-preserving 4D rotations, the perspective denominator and the cube's topology through each dimension. |
| `superformula-3d` | Aligned the equatorial trace's longitude interval with the full mesh. Documented the radius clipping used by the renderer. |
| `gyroid` | Added the spatial frequency to the displayed level set and checked the tetrahedral interpolation. The mesh is a finite nodal approximation. |
| `lissajous-3d` | Checked all amplitudes, angular frequencies, phases and projected-axis selections. Clarified the period and joined tube seams only where positions and directions agree. |

## References

- [Fay butterfly parameterizations](https://mathworld.wolfram.com/ButterflyCurve.html)
- [Quadratic escape criterion](https://math.bu.edu/DYSYS/FRACGEOM2/node1.html)
- [Fixed-edge membrane modes](https://users.hep.manchester.ac.uk/u/rjones/rect_modes/modes.html)
- [Figure-eight Klein bottle immersion](https://webapps.math.uci.edu/~vmm/Surface/klein_bottle/klein_bottle.html)
- [Delaunator implementation](https://github.com/mapbox/delaunator)
- [Gravitational integration time scales](https://academic.oup.com/mnras/article/495/4/4306/5847694)
- [Hyperbolic time of flight, NASA JPL](https://spsweb.fltops.jpl.nasa.gov/portaldataops/mpg/MPG_Docs/MPG%20Book/Release/Chapter7-OrbitalMechanics.pdf#page=23)
- [Restricted three-body equations and Jacobi constant, NASA JPL](https://ssd.jpl.nasa.gov/tools/periodic_orbits.html)
