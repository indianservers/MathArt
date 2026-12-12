import {rosettes,lunarStitching,tidalLocking,analemma,eclipseShadow,venusTransit,transferWindow,gravityAssist,exoplanetTransit} from './planetary-models.ts'
import {lagrangeContours,resonanceGaps} from './planetary-dynamics.ts'

export const planetaryModels = {
  'precessing-orbit-rosettes':rosettes,
  'earth-moon-stitching':lunarStitching,
  'tidal-locking':tidalLocking,
  'analemma':analemma,
  'eclipse-shadow-lab':eclipseShadow,
  'venus-transits':venusTransit,
  'lagrange-point-contours':lagrangeContours,
  'asteroid-belt-resonance-gaps':resonanceGaps,
  'planetary-transfer-windows':transferWindow,
  'gravity-assist-explorer':gravityAssist,
  'exoplanet-transit-light-curves':exoplanetTransit,
}
