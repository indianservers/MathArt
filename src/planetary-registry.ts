import type {Control, Experiment, Params} from './registry.ts'

const slider = (id: string, label: string, value: number, min: number, max: number, step = 1): Control =>
  ({id, label, value, min, max, step})
const select = (id: string, label: string, value: number, choices: string[]): Control =>
  ({...slider(id, label, value, 0, choices.length - 1), choices})

export const orbitalCameraControls:Control[]=[
  {...select('orbitView','Canvas view',0,['2D','3D']),hidden:true},
  slider('cameraAzimuth','Camera azimuth (°)',28,0,360),
  slider('cameraElevation','Camera elevation (°)',26,-90,90,.001),
]

type Definition = [
  slug: string, name: string, description: string, formula: string, controls: Control[],
  presets: [string, number | Params][], insight: string, related: string[], difficulty?: string,
]

export const planetaryExtensionStart = 80
export const lunarStitchSlug = 'earth-moon-stitching'
export const lunarSiderealDays = 27.322
export const lunarDistanceAU = .002570
export const planetaryExtensions: Definition[] = [
  ['precessing-orbit-rosettes', 'Precessing Orbit Rosettes',
    'Turn an ellipse through successive angles and find which rotations make a closed rosette.',
    String.raw`r=\frac{a(1-e^2)}{1+e\cos f},\qquad \theta=f+\frac{f}{2\pi}\Delta\omega`,
    [slider('advance', 'Perihelion advance per lap (°)', 45, -90, 120), slider('e', 'Eccentricity', .6, 0, .9, .01), slider('laps', 'Orbits to trace', 8, 1, 24)],
    [['Fixed ellipse', 0], ['Threefold', 120], ['Sixfold', 60], ['Eightfold', 45], ['Slow advance', 13], ['Backward precession', -45]],
    'The angle of perihelion advances steadily in this geometric model. The orientation repeats when the sum of the advances is a multiple of 360°. A 45° advance needs eight laps.',
    ['kepler-orbits', 'venus-rose', 'orbital-resonance']],
  ['tidal-locking', 'Tidal Locking',
    'Follow the same surface marker from above the orbit and from the planet’s point of view.',
    String.raw`\phi_{\rm visible}=\phi_0+2\pi(s-1)t\,,\quad s=\omega_{\rm spin}/\omega_{\rm orbit}`,
    [slider('spin', 'Moon spins per orbit', 1, -2, 3, .05), slider('face', 'Starting marker longitude (°)', 25, -180, 180)],
    [['Locked', 1], ['No spin', 0], ['Two spins', 2], ['Slow spin', .5], ['Faster spin', 1.5], ['Retrograde spin', -1]],
    'A moon with one prograde spin per circular orbit keeps the same face toward the planet. A marker disappears behind the limb once its angular distance from the center of the near side exceeds 90°.',
    ['binary-stars', 'orbital-resonance', 'eclipse-shadow-lab'], 'Beginner'],
  ['analemma', 'The Analemma',
    'Plot the Sun at mean noon for a year and separate the effects of axial tilt and orbital eccentricity.',
    String.raw`\delta=\arcsin(\sin\varepsilon\sin\lambda),\qquad E_{\rm time}=L-\alpha`,
    [slider('tilt', 'Axial tilt (°)', 23.44, 0, 55, .01), slider('e', 'Orbital eccentricity', .0167, 0, .12, .0001), slider('perihelion', 'Solar longitude at perihelion (°)', 283, 0, 360)],
    [['Earth', 23.44], ['Eccentricity alone', 0], ['Tilt alone', {e:0}], ['Low tilt', 12], ['High tilt', 45], ['Summer perihelion', {perihelion:90}]],
    'The vertical axis shows solar declination. The horizontal axis shows the difference between apparent and mean solar time, with one degree equal to four minutes. Tilt alone makes a symmetric figure eight. Eccentricity changes how quickly the Sun moves along the ecliptic.',
    ['kepler-orbits', 'precessing-orbit-rosettes', 'venus-transits']],
  ['eclipse-shadow-lab', 'Eclipse Shadow Lab',
    'Follow the Moon through a new moon or a full orbit and watch the solar shadow cross or miss Earth.',
    String.raw`\begin{gathered}\alpha_{\rm Sun}\approx0.267^\circ,\quad R_{\rm Moon}=0.2727R_\oplus\\r_{\rm pen}=R_{\rm Moon}+d_\parallel\tan\alpha_{\rm Sun},\quad r_{\rm core}=R_{\rm Moon}-d_\parallel\tan\alpha_{\rm Sun}\end{gathered}`,
    [slider('distance', 'Moon distance (Earth radii)', 57, 55, 64, .1), slider('tilt', 'Moon orbit inclination (°)', 5.15, 0, 12, .05), slider('node', 'New moon angle from node (°)', 4, -90, 90), select('span', 'Playback span', 0, ['New moon close-up', 'Full orbit'])],
    [['Total eclipse', {node:0}], ['Annular eclipse', {distance:64,node:0}], ['Shadow grazes Earth', {node:10}], ['Shadow misses', {node:40}], ['Coplanar orbit', {tilt:0}], ['Full lunar orbit', {span:1}]],
    'The diagram looks along the Sun–Earth line and shows where the shadow intersects an Earth-centered plane. Here d∥ is the Moon’s distance along the Sun–Earth axis, positive toward the Sun. The core is an umbra when its signed radius is positive and an antumbra with the absolute radius when it is negative. The shaded penumbra is the region of partial eclipse in this simplified model. Far-off shadows are pinned to the edge of the view.',
    ['tidal-locking', 'venus-transits', 'exoplanet-transit-light-curves'], 'Beginner'],
  ['venus-transits', 'When Does Venus Transit?',
    'Step through inferior conjunctions and see which projected paths actually cross the solar disk.',
    String.raw`\tan\beta=\frac{z_{\rm Venus}}{\sqrt{x_{\rm obs}^2+y_{\rm obs}^2}}`,
    [slider('tilt', 'Venus orbit inclination (°)', 3.39, 0, 8, .01), slider('node', 'First conjunction from node (°)', 0, 0, 360), slider('passes', 'Conjunctions to compare', 6, 1, 12)],
    [['Aligned first pass', 3.39], ['Every pass crosses', 0], ['Nearly coplanar', .1], ['Modest tilt', .8], ['Steep tilt', 7], ['First pass misses', {node:45}]],
    'The timeline divides into separate conjunction close-ups. The circular-orbit approximation uses the real Earth–Venus synodic period to shift the angle of each encounter. Vertical offsets are compressed outside the solar disk so far misses stay visible.',
    ['venus-rose', 'eclipse-shadow-lab', 'exoplanet-transit-light-curves']],
  ['lagrange-point-contours', 'Lagrange Point Contours',
    'Change the mass ratio, find the five equilibrium points and nudge a test particle near one.',
    String.raw`\begin{gathered}\Omega=\frac{x^2+y^2}{2}+(1-\mu)f(r_1)+\mu f(r_2),\quad \nabla\Omega=0\\f(r)=\begin{cases}1/r & r\ge c\\(3-r^2/c^2)/(2c)&r<c\end{cases},\quad c=0.018\end{gathered}`,
    [slider('mu', 'Secondary fraction of total mass', .012, .001, .5, .001), select('point', 'Release near', 3, ['L1','L2','L3','L4','L5']), slider('offset', 'Initial horizontal displacement', .04, 0, .15, .005)],
    [['Earth–Moon-like', .012], ['Sun–Jupiter-like', .001], ['Equal masses', .5], ['Near L1', {point:0}], ['Near L2', {point:1}], ['Near L5', {point:4}]],
    'Contours and trajectories use the circular restricted three-body model. Distance between the primaries and their angular speed are both one. The test particle starts at rest in the rotating frame. Its motion includes the Coriolis acceleration. The displayed potential and force use the same softened core within 0.018 distance units of either primary. The Jacobi value provides a check on numerical drift.',
    ['three-body', 'binary-stars', 'gravity-assist-explorer'], 'Advanced'],
  ['asteroid-belt-resonance-gaps', 'Asteroid Belt Resonance Gaps',
    'Fast-forward a seeded asteroid belt and compare the remaining orbits with the 3:1 and 5:2 resonances.',
    String.raw`a_{m:n}=a_J\left(\frac{M_\odot}{M_\odot+M_J}\right)^{1/3}(n/m)^{2/3},\qquad a=\left(2/r-v^2/GM_\odot\right)^{-1}`,
    [slider('mass', 'Jupiter mass multiplier', 10, 0, 12, .5), slider('e', 'Jupiter orbital eccentricity', .14, 0, .18, .01), select('resonance', 'Resonance guides', 0, ['Both','3:1','5:2'])],
    [['Accelerated model', 10], ['No Jupiter', 0], ['One Jupiter mass', 1], ['Gentler perturbations', 6], ['Circular Jupiter orbit', {e:0}], ['5:2 guide', {resonance:2}]],
    'Massless particles start in a band of semimajor axes. The model removes particles that leave the main belt or develop planet-crossing orbits. Jupiter’s mass is boosted in the default preset to show changes over a short simulation. The histogram counts surviving particles by their current semimajor axis and reports survivors beyond the plotted range separately. Narrow gaps in the measured belt develop over far longer periods.',
    ['orbital-resonance', 'three-body', 'lagrange-point-contours'], 'Advanced'],
  ['planetary-transfer-windows', 'Planet-to-Planet Transfer Windows',
    'Choose when to depart and see whether a Hohmann transfer arrives alongside its target planet.',
    String.raw`a_t=(r_1+r_2)/2,\qquad t_t=\pi\sqrt{a_t^3/GM},\qquad \phi=\pi-n_2t_t`,
    [slider('phase', 'Target lead at departure (°)', 44.35, 0, 360, .01), slider('target', 'Target orbit radius (AU)', 1.524, .4, 3, .001), select('mode', 'Departure timing', 0, ['Use target lead','Calculate intercept'])],
    [['Earth to Mars', 44.35], ['Leave too early', 10], ['Leave too late', 80], ['Intercept Mars', {mode:1}], ['Intercept Venus', {target:.723,mode:1}], ['Wider transfer', {target:2.4,mode:1}]],
    'The spacecraft coasts halfway around an ellipse tangent to both circular orbits. Earth and the destination both continue moving throughout the transfer. Calculate intercept chooses the starting phase that brings the target to the opposite side at arrival.',
    ['kepler-orbits', 'orbital-resonance', 'gravity-assist-explorer']],
  ['gravity-assist-explorer', 'Gravity Assist Explorer',
    'Bend a flyby around a moving planet and compare incoming and outgoing velocity in two reference frames.',
    String.raw`\delta=2\arctan\left(\frac{GM}{|b|v_\infty^2}\right),\qquad \mathbf v_\odot=\mathbf v_\infty+\mathbf v_p,\quad M=e\sinh H-H`,
    [slider('impact', 'Impact parameter magnitude', 1.15, .5, 2.2, .05), select('side', 'Pass on which side?', 0, ['Behind the planet','Ahead of the planet']), slider('speed', 'Incoming relative speed', 1, .65, 1.8, .05), slider('planet', 'Planet orbital speed', .8, 0, 1.4, .05)],
    [['Standard flyby', 1.15], ['Close flyby', .55], ['Distant flyby', 2], ['Ahead of planet', {side:1}], ['Stationary planet', {planet:0}], ['Fast approach', {speed:1.6}]],
    'The drawing uses a two-body hyperbola and advances the hyperbolic mean anomaly M uniformly in time. The arrows show the incoming and outgoing asymptotic velocities. The planet-relative speed is unchanged. Adding the planet’s orbital velocity makes the Sun-relative speed depend on the turn direction.',
    ['three-body', 'planetary-transfer-windows', 'binary-stars']],
  ['exoplanet-transit-light-curves', 'Exoplanet Transit Light Curves',
    'Watch a planet cross a star and see how the size and path of the planet shape the brightness dip.',
    String.raw`F=1-\frac{A_{\rm overlap}(R_\star,R_p,d)}{\pi R_\star^2}`,
    [slider('radius', 'Planet radius / star radius', .22, .04, .45, .01), slider('impact', 'Impact parameter (star radii)', .35, 0, 1.5, .01), slider('speed', 'Sky-plane speed (star radii/hour)', 1, .4, 2, .05)],
    [['Typical transit', .22], ['Small planet', .08], ['Large planet', .4], ['Central crossing', {impact:0}], ['Grazing transit', {impact:1.08}], ['Missed transit', {impact:1.46}]],
    'The star has uniform surface brightness and the planet is opaque. For a full transit the depth is the square of the radius ratio. A grazing transit blocks less area and lacks the flat bottom of a full crossing.',
    ['venus-transits', 'eclipse-shadow-lab', 'kepler-orbits'], 'Beginner'],
  [lunarStitchSlug, 'Earth–Moon Orbital Stitching',
    'Draw luminous connections between Earth and its Moon as they travel together around the Sun.',
    String.raw`\mathbf r_M(t)=\mathbf r_E(t)+\mathbf r_{M/E}(t),\quad M=E-e\sin E`,
    [slider('years', 'Duration (years)', 1, .05, 8, .001), slider('interval', 'Connection interval (days)', 1, .25, 14, .25),
      slider('phaseA','Earth starting angle (°)',0,0,360),
      slider('phaseB','Moon starting angle (°)',45,0,360), select('orbitModel','Orbit model',0,['Keplerian ellipses','Circular approximation'])],
    [['One Earth year',1], ['One lunar orbit',{years:.075,interval:.25}], ['Half-year weave',{years:.5,interval:.5}],
      ['Two-year weave',{years:2}], ['Weekly connections',{interval:7}], ['Opposite starting position',{phaseB:225}]],
    'Earth and the Moon follow fixed Keplerian ellipses by default. The Moon’s orbit is inclined about 5.1° to the ecliptic and takes 27.322 days. The lunar semimajor axis is 384,400 km (0.00257 AU). The close-up uses a separate scale to show the lunar orbit. Dense settings display a subset of the sampled connections and report their spacing.',
    ['venus-rose', 'tidal-locking', 'eclipse-shadow-lab'], 'Beginner'],
]

export function extendedPlanetaryExperiments(category: Experiment['category']): Experiment[] {
  return planetaryExtensions.map(([slug,name,description,formula,controls,presets,insight,related,difficulty='Intermediate'],index)=>{
    const modelControls=['analemma','asteroid-belt-resonance-gaps'].includes(slug)?controls:[...controls,...orbitalCameraControls]
    const defaults=Object.fromEntries(modelControls.map(control=>[control.id,control.value]))
    return {id:planetaryExtensionStart+index,slug,name,category,description,formula,controls:modelControls,defaults,insight,related,difficulty,dimension:2,vector:true,
      presets:presets.map(([name,value])=>({name,params:{...defaults,...(typeof value==='number'?{[controls[0].id]:value}:value)}})),
    }
  })
}

export function startingPlanetaryTime(slug: string, params?: Params){
  if(slug==='eclipse-shadow-lab'||slug==='exoplanet-transit-light-curves')return .5
  if(slug==='tidal-locking')return .25
  if(slug==='venus-transits')return .5/(params?.passes??6)
  return 1
}
