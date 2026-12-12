import {eccentricAnomaly,radians,tau} from './planetary-drawing.ts'
import {lunarDistanceAU,lunarSiderealDays} from './planetary-registry.ts'
import type {SpatialPoint} from './planetary-orbit-view.ts'

type OrbitElements = readonly [radius:number,eccentricity:number,inclination:number,perihelion:number,node:number]
// Fixed, rounded J2000 elements from JPL's approximate-positions table.
// Earth uses the Earth–Moon barycenter elements as an approximation.
export const meanPlanetElements:readonly OrbitElements[]=[
 [.387099,.205636,7.00498,77.4578,48.3308],
 [.723336,.006777,3.39468,131.6025,76.6798],
 [1.000003,.016711,0,102.9377,0],
 [1.523710,.093394,1.84969,-23.9436,49.5595],
 [5.202887,.048386,1.30440,14.7285,100.4739],
 [9.536676,.053862,2.48599,92.5989,113.6624],
 [19.189165,.047257,.77264,170.9543,74.0169],
 [30.069923,.008590,1.77004,44.9648,131.7842],
]
const lunarElements:OrbitElements=[lunarDistanceAU,.0549,5.145,0,0]

export function meanOrbit([radius,e,i,perihelion,node]:OrbitElements,period:number,phase:number,scale=1){
 const omega=(perihelion-node)*radians,ascending=node*radians,tilt=i*radians
 const cw=Math.cos(omega),sw=Math.sin(omega),cn=Math.cos(ascending),sn=Math.sin(ascending),ci=Math.cos(tilt),si=Math.sin(tilt)
 const xBasis=[cw*cn-sw*sn*ci,cw*sn+sw*cn*ci,sw*si]
 const yBasis=[-sw*cn-cw*sn*ci,-sw*sn+cw*cn*ci,cw*si]
 const a=radius*scale,b=a*Math.sqrt(1-e*e)
 return (days:number):SpatialPoint=>{
  const E=eccentricAnomaly(tau*days/period+phase,e)
  const x=a*(Math.cos(E)-e),y=b*Math.sin(E)
  return [x*xBasis[0]+y*yBasis[0],x*xBasis[1]+y*yBasis[1],x*xBasis[2]+y*yBasis[2]]
 }
}

export function lunarOrbit(phase:number,scale=1){
 return meanOrbit(lunarElements,lunarSiderealDays,phase,scale)
}
