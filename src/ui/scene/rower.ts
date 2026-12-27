import { BoxGeometry, type BufferGeometry, CapsuleGeometry, Color, CylinderGeometry, IcosahedronGeometry, SphereGeometry, TorusGeometry } from 'three'
import type { Avatar } from '../../content/avatar'
import { merge, part } from './kit'

const shade = (hex: string, by: number) => '#' + new Color(hex).offsetHSL(0, 0, by).getHexString()
const half = (r: number) => new SphereGeometry(r, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2)
const ball = (r: number) => new SphereGeometry(r, 14, 10)

/** The rower sits facing +z. People in RowQuest have no faces; their hair, clothes and colours tell them apart. */
export function buildRower(a: Avatar): { torso: BufferGeometry; arm: BufferGeometry; legs: BufferGeometry } {
  const { skin, cloth, trim, hairColor: hair, headColor: worn } = a
  const body = [
    part(new CapsuleGeometry(0.34, 0.62, 4, 10), cloth, [0, 0.52, 0], [1.05, 1, 0.8]),
    part(new CylinderGeometry(0.1, 0.11, 0.2, 8), skin, [0, 1.02, 0]), part(ball(0.25), skin, [0, 1.25, 0]),
  ]
  if (a.outfit === 'coat') body.push(part(new BoxGeometry(0.75, 0.12, 0.5), trim, [0, 0.22, 0]))
  if (a.outfit === 'vest') body.push(part(new CapsuleGeometry(0.36, 0.42, 4, 10), trim, [0, 0.5, 0], [1.05, 0.95, 0.8]), part(new BoxGeometry(0.16, 0.8, 0.1), cloth, [0, 0.52, 0.27]))
  if (a.outfit === 'robe') body.push(part(new TorusGeometry(0.17, 0.045, 6, 16), trim, [0, 0.94, 0.02], 1, [Math.PI / 2, 0, 0]), part(new BoxGeometry(0.09, 0.66, 0.08), trim, [0, 0.56, 0.27]), part(new CylinderGeometry(0.36, 0.5, 0.4, 12), cloth, [0, 0.08, 0.08], [1, 1, 0.95]))

  const top = part(half(0.275), hair, [0, 1.27, -0.01], 1, [-0.32, 0, 0])
  switch (a.head) {
    case 'short': body.push(top); break
    case 'curly': body.push(top, ...[[0, 1.5, -0.04], [0.17, 1.44, 0], [-0.17, 1.44, 0], [0.1, 1.47, 0.12], [-0.1, 1.47, 0.12], [0.22, 1.3, -0.08], [-0.22, 1.3, -0.08], [0.1, 1.36, -0.21], [-0.1, 1.36, -0.21], [0, 1.2, -0.23]].map(([x, y, z], i) => part(new IcosahedronGeometry(0.115, 1), i % 2 ? hair : shade(hair, 0.03), [x!, y!, z!]))); break
    case 'long': body.push(top, part(new CapsuleGeometry(0.2, 0.42, 4, 10), hair, [0, 1.06, -0.15], [1.15, 1, 0.6])); break
    case 'bun': body.push(top, part(ball(0.13), hair, [0, 1.5, -0.17])); break
    case 'kufi': body.push(part(new CylinderGeometry(0.235, 0.258, 0.15, 16), worn, [0, 1.41, -0.02]), part(new CylinderGeometry(0.262, 0.262, 0.04, 16), shade(worn, -0.1), [0, 1.34, -0.02])); break
    case 'hijab': body.push(part(ball(0.3), worn, [0, 1.26, -0.055], [1, 1.04, 1]), part(ball(0.225), skin, [0, 1.245, 0.085]), part(new CylinderGeometry(0.24, 0.43, 0.32, 14), worn, [0, 0.96, 0], [1, 1, 0.85])); break
    case 'hood': body.push(part(ball(0.32), worn, [0, 1.28, -0.07], [1, 1.1, 1.05]), part(ball(0.23), skin, [0, 1.25, 0.095]), part(new TorusGeometry(0.27, 0.08, 7, 16), worn, [0, 0.98, 0], [1, 0.85, 1], [Math.PI / 2, 0, 0])); break
    case 'turban': body.push(part(new TorusGeometry(0.2, 0.095, 8, 18), worn, [0, 1.41, -0.01], 1, [Math.PI / 2 - 0.12, 0, 0]), part(new TorusGeometry(0.14, 0.09, 8, 16), shade(worn, -0.05), [0, 1.5, -0.03], 1, [Math.PI / 2 + 0.16, 0, 0]), part(ball(0.13), worn, [0, 1.53, -0.02])); break
    case 'cap': body.push(part(half(0.272), worn, [0, 1.29, 0]), part(new CylinderGeometry(0.2, 0.2, 0.03, 16), shade(worn, -0.08), [0, 1.31, 0.21], [1, 1, 1.05])); break
    case 'sunhat': body.push(part(new CylinderGeometry(0.47, 0.5, 0.035, 20), worn, [0, 1.37, 0]), part(half(0.26), worn, [0, 1.37, 0], [1, 0.8, 1]), part(new CylinderGeometry(0.262, 0.262, 0.06, 18), trim, [0, 1.41, 0])); break
    case 'bald': break
  }
  if (a.beard === 'short') body.push(part(ball(0.2), hair, [0, 1.145, 0.06], [1.08, 0.62, 1.02]))
  if (a.beard === 'full') body.push(part(ball(0.215), hair, [0, 1.1, 0.075], [1.05, 0.95, 0.95]), part(ball(0.13), hair, [0, 0.95, 0.12], [1, 1.1, 0.7]))
  if (a.glasses === 'round') body.push(...[-0.1, 0.1].map(x => part(new TorusGeometry(0.07, 0.014, 6, 16), '#2a2d30', [x, 1.28, 0.245], 1, [0, x * 2.2, 0])), part(new BoxGeometry(0.07, 0.016, 0.02), '#2a2d30', [0, 1.29, 0.262]))
  if (a.glasses === 'sun') body.push(...[-0.1, 0.1].map(x => part(new BoxGeometry(0.155, 0.1, 0.03), '#15181b', [x, 1.28, 0.24], 1, [0, x * 2.2, 0])), part(new BoxGeometry(0.4, 0.02, 0.03), '#15181b', [0, 1.32, 0.235]))

  return {
    torso: merge(body),
    arm: merge([part(new CapsuleGeometry(0.1, 0.62, 3, 7), cloth, [0, 0, 0.36], 1, [Math.PI / 2, 0, 0]), part(new CylinderGeometry(0.108, 0.108, 0.09, 9), trim, [0, 0, 0.62], 1, [Math.PI / 2, 0, 0]), part(new SphereGeometry(0.1, 8, 6), skin, [0, 0, 0.76])]),
    legs: merge([-0.2, 0.2].map(x => part(new CapsuleGeometry(a.outfit === 'robe' ? 0.16 : 0.12, 0.7, 3, 7), a.outfit === 'robe' ? cloth : '#33424d', [x, 0.15, 0.55], 1, [Math.PI / 2 - 0.35, 0, 0]))),
  }
}
