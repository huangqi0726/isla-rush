import * as T from 'three/webgpu'
import { attribute } from 'three/tsl'
import { nightLight } from './surfaces'
import { type Kit } from './kit'
import { arm, boot, glove, leg, lensFront, rangefinder, rangefinderStrap } from './jiyao-body'
import { jiYaoHead, portraitSmile } from './jiyao-portrait'
import { belt, racingJacket, scarfEnd } from './jiyao-jacket'
import { eyeLevel } from './jiyao-shape'

// Each rigid section is merged once. The driver retains the same silhouette
// and steering joints with no lower body, loose cloth or fine facial motion.
export function buildJiYao(root: T.Group, driver: boolean) {
  const cloth = new T.MeshLambertNodeMaterial({ vertexColors: true, side: T.DoubleSide })
  cloth.emissiveNode = attribute('color', 'vec3').mul(nightLight.mul(0.232).add(0.047))
  const gloss = new T.MeshStandardNodeMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    roughness: 0.262,
    metalness: 0.178,
  })
  gloss.emissiveNode = attribute('color', 'vec3').mul(nightLight.mul(0.452).add(0.193))
  const parts: T.BufferGeometry[] = []
  function geometry(k: Kit) {
    const g = k.geometry()
    parts.push(g)
    return g
  }
  function joint(parent: T.Object3D, name: string) {
    const o = new T.Group()
    o.name = name
    parent.add(o)
    return o
  }
  function piece(parent: T.Object3D, name: string, k: Kit, polished = false) {
    const o = new T.Mesh(geometry(k), polished ? gloss : cloth)
    o.name = name
    o.castShadow = !driver && !polished
    o.receiveShadow = !driver
    parent.add(o)
    return o
  }
  const hips = joint(root, 'hips'),
    chest = joint(root, 'jacket')
  const head = joint(chest, 'head')
  head.position.set(0, eyeLevel - 0.006, -0.011)
  head.scale.set(driver ? 1.115 : 1.238, driver ? 1 : 1.117, driver ? 1.056 : 1.126)
  const jacket = piece(chest, 'racing-jacket', racingJacket(driver))
  jacket.scale.x = driver ? 1.077 : 1.136
  const { face, eyes, mouth, lens } = jiYaoHead(driver)
  const lips = driver ? undefined : piece(head, 'mouth', mouth)
  const expression = driver
    ? undefined
    : {
        eyes: piece(head, 'eyes', eyes),
        mouth: lips!,
        neutral: lips!.geometry,
        smiles: [geometry(portraitSmile(0)), geometry(portraitSmile(1))],
        strap: piece(chest, 'rangefinder-strap', rangefinderStrap()),
        glass: piece(head, 'goggles', lens, true),
        scarf: joint(chest, 'scarf'),
      }
  if (expression) {
    expression.mouth.position.y = -0.068
    expression.mouth.castShadow = expression.eyes.castShadow = false
    expression.scarf.position.set(-0.089, 0.494, 0.058)
    piece(expression.scarf, 'kerchief', scarfEnd())
    piece(hips, 'belt', belt()).scale.x = 1.132
  } else {
    // These small kits have already been tessellated. Append their arrays
    // rather than creating temporary Three geometries to merge them.
    for (const k of [eyes, lens]) {
      face.p.push(...k.p)
      face.n.push(...k.n)
      face.c.push(...k.c)
    }
    for (let i = 0; i < mouth.p.length; i += 3) face.p.push(mouth.p[i], mouth.p[i + 1] - 0.068, mouth.p[i + 2])
    face.n.push(...mouth.n)
    face.c.push(...mouth.c)
  }
  piece(head, 'portrait', face)
  const camera = joint(root, 'rangefinder')
  const cameraLens = joint(camera, 'lens')
  cameraLens.position.set(...lensFront)
  if (!driver) piece(camera, 'camera-body', rangefinder())
  const sides = [-1, 1].map(f => {
    const name = f < 0 ? 'left' : 'right'
    const { upper, lower } = arm(f, driver)
    const hand = joint(root, name + '-wrist')
    const grip = joint(hand, name + '-grip')
    grip.position.set(0, -0.088, 0.02)
    const gloveMesh = piece(hand, name + '-glove', glove(f, driver, true))
    const closed = gloveMesh.geometry
    const open = driver ? closed : geometry(glove(f, false, false))
    const wave = driver || f < 0 ? open : geometry(glove(f, false, false, true))
    const pants = driver ? undefined : leg(f)
    return {
      f,
      hand,
      grip,
      glove: gloveMesh,
      open,
      closed,
      wave,
      upper: piece(root, name + '-sleeve', upper),
      lower: piece(root, name + '-cuff', lower),
      leg: pants
        ? {
            thigh: piece(root, name + '-thigh', pants.thigh),
            shin: piece(root, name + '-shin', pants.shin),
            boot: piece(root, name + '-boot', boot(f)),
          }
        : undefined,
    }
  })
  for (const { upper, lower, leg, glove } of sides) {
    upper.scale.x = upper.scale.z = driver ? 1.06 : 1.142
    lower.scale.x = lower.scale.z = driver ? 1.043 : 1.119
    glove.scale.x = glove.scale.z = 1.061
    if (leg) {
      leg.thigh.scale.x = leg.thigh.scale.z = 1.084
      leg.shin.scale.x = leg.shin.scale.z = 1.092
    }
  }
  return {
    root,
    hips,
    chest,
    head,
    camera,
    cameraLens,
    sides,
    expression,
    driver,
    dispose() {
      root.removeFromParent()
      root.clear()
      for (const g of parts) g.dispose()
      cloth.dispose()
      gloss.dispose()
    },
  }
}
export type JiYaoRig = ReturnType<typeof buildJiYao>
