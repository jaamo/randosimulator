import * as THREE from 'three'
import { BIKES, DRINK, FOODS } from '../shared/game'
import { BIKE_MID_Z, buildBike, FOOD_Y, foodFigure, studioLights } from './bikeview'
import type { BikeId } from './scene/cockpit'

/**
 * Icons for the foods, the energy drink and the bikes: small pictures of their 3D models,
 * rendered once the first time one is asked for and kept as images.
 */
const SIZE = 160
let icons: Map<string, string> | null = null

function renderAll(): Map<string, string> {
  const out = new Map<string, string>()
  let renderer: THREE.WebGLRenderer
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
  } catch {
    return out
  }
  renderer.setSize(SIZE, SIZE, false)
  const scene = new THREE.Scene()
  studioLights(scene)
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 30)
  const shoot = (key: string, model: THREE.Object3D, from: THREE.Vector3, at: THREE.Vector3) => {
    scene.add(model)
    camera.position.copy(from)
    camera.lookAt(at)
    renderer.render(scene, camera)
    out.set(key, renderer.domElement.toDataURL('image/png'))
    scene.remove(model)
  }
  for (const food of [...FOODS, DRINK]) {
    const figure = foodFigure(food.id)
    figure.rotation.y = -0.6
    shoot(`food:${food.id}`, figure, new THREE.Vector3(0, FOOD_Y + 0.42, 1.8), new THREE.Vector3(0, FOOD_Y, 0))
  }
  for (const bike of BIKES) {
    // From the drive side, a little ahead of the bike.
    const { group } = buildBike(bike.id as BikeId)
    group.position.z = -BIKE_MID_Z
    const turned = new THREE.Group()
    turned.add(group)
    turned.rotation.y = -1.15
    shoot(`bike:${bike.id}`, turned, new THREE.Vector3(0, -0.25, 3.7), new THREE.Vector3(0, -0.52, 0))
  }
  renderer.dispose()
  renderer.forceContextLoss()
  return out
}

const icon = (key: string) => (icons ??= renderAll()).get(key) ?? ''

export const foodIcon = (id: string) => icon(`food:${id}`)
export const bikeIcon = (id: string) => icon(`bike:${id}`)

/** An icon as an element. Falls back to nothing when the pictures could not be made. */
export function iconImage(src: string, className = 'icon'): HTMLElement {
  if (!src) return Object.assign(document.createElement('span'), { className })
  return Object.assign(document.createElement('img'), { src, className, alt: '', draggable: false })
}
