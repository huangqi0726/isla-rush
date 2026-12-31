import { panoramas, type Panorama } from '../core/panorama'
import { dist, type Point } from '../core/math'
import { paints } from './data'
import type { SaveData } from './save'

// Region order is permanent. Wrap 0 means the original paint on the car.
// The photograph achievement and the latest replaceable postcard are separate.
export const liveries = [
  { name: '浪花白昼', primary: '#0877ab', secondary: '#1ddcbb', flash: '#fff6c7', accent: '#ff6743' },
  { name: '冰川极光', primary: '#435dd7', secondary: '#883cca', flash: '#c5fffb', accent: '#49efd0' },
  { name: '沙海落日', primary: '#c04729', secondary: '#ff9c15', flash: '#ffe6a6', accent: '#501c45' },
  { name: '午夜电波', primary: '#5624b9', secondary: '#e21b85', flash: '#40fffe', accent: '#171b45' },
  { name: '松林倒影', primary: '#076653', secondary: '#51bb78', flash: '#fbe29e', accent: '#192f35' },
  { name: '麦田来风', primary: '#eb7223', secondary: '#fbc338', flash: '#fffbd5', accent: '#236279' },
  { name: '熔岩之心', primary: '#9c2127', secondary: '#e34019', flash: '#ffcc60', accent: '#221934' },
] as const
export function nearPanorama(point: Point) {
  return panoramas.find(
    v => Math.abs(v.pose.x - point.x) < 32 && Math.abs(v.pose.z - point.z) < 32 && dist(point, v.pose) < 32
  )
}
export function paintFor(save: SaveData, model: number) {
  return liveries[save.wraps[model] - 1]?.primary ?? paints[save.paints[model]]
}
export function awardPhoto(save: SaveData, view: Panorama) {
  if (save.photos[view.region]) return false
  save.photos[view.region] = true
  return true
}
export function applyWrap(save: SaveData, choice: number) {
  if (!Number.isInteger(choice) || choice < 0 || choice > liveries.length || choice === save.wraps[save.model])
    return false
  if (choice && !save.photos[choice - 1]) return false
  save.wraps[save.model] = choice
  return true
}
