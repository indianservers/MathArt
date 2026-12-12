import {bySlug} from './registry.ts'

export const isCurveStudio = (slug: string) => slug === 'curves' || slug === 'spirograph'

export const curveFamilies = [
  {slug:'rose-curves', label:'Rose Curve', preset:4},
  {slug:'maurer-rose', label:'Maurer Rose', preset:0},
  {slug:'lissajous', label:'Lissajous', preset:1},
  {slug:'harmonograph', label:'Harmonograph', preset:0},
  {slug:'hypotrochoid', label:'Spirograph', preset:0},
].map(family => ({...family, experiment:bySlug[family.slug]}))

export const curveLayerColors = ['#ed84ff','#47cfff','#ffad70','#74ecc8','#a693ff']
