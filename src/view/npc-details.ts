import { stripe, forward, ink, ivory, silver, slate, sides, type Parts } from './npc-body'
import { equipment } from './regional-traffic'

export function bodyDetails({ trim: k, paint: p, model: m, low }: Parts) {
  const { kind, roof: h, belt: y, width: w, length: l } = m
  switch (kind) {
    case 'surf':
      k.box(ivory, [0, y - 0.085, 0], [2 * w + 0.033, 0.138, 2 * l - 0.328])
      for (const f of sides) {
        k.box(ink, [0, h + 0.059, f * 0.931], [1.575, 0.115, 0.139])
        k.box(ivory, [f * 0.883, y + 0.43, -0.348], [0.094, 0.842, 0.066], [0, 0, 0.136 * f])
      }
      k.ball('#ff7c36', [0, h + 0.16, 0.026], [0.445, 0.082, 1.927], [0, 0, 0], low ? 0 : 1)
      k.box('#ffec8a', [0, h + 0.227, 0.016], [0.112, 0.034, 3.305])
      if (!low) for (const s of sides) k.box(slate, [0, h + 0.216, s * 0.79], [0.941, 0.056, 0.063])
      break
    case 'taxi':
      k.box(ink, [0, h + 0.043, 0.079], [0.907, 0.084, 0.38])
      k.box('#ffe3a1', [0, h + 0.169, 0.079], [0.765, 0.211, 0.285])
      for (const s of sides) {
        k.box(ink, [s * (w + 0.009), 0.834, 0], [0.033, 0.128, 1.607])
        if (!low)
          for (let i = -5; i <= 5; i++)
            k.box(ivory, [s * (w + 0.028), 0.834 + (i % 2) * 0.047, i * 0.138], [0.028, 0.068, 0.077])
      }
      if (!low) for (let i = -2; i <= 2; i++) k.box(ink, [i * 0.119, h + 0.177, 0.08], [0.068, 0.076, 0.301])
      break
    case 'pickup':
      k.box(slate, [0, y + 0.009, 1.355], [1.883, 0.048, 1.803])
      k.box('#b77341', [0, y + 0.397, 1.346], [1.443, 0.803, 1.42])
      for (const s of sides) {
        p.box('#efefef', [s * 0.932, y + 0.045, 1.351], [0.142, 0.168, 1.85])
        k.box('#eac396', [s * 0.507, y + 0.406, 1.339], [0.087, 0.842, 1.448])
        if (!low) k.box(ink, [s * 0.497, y + 0.503, 2.069], [0.115, 0.136, 0.036])
      }
      if (!low) {
        for (let n = 0; n < 3; n++) k.box('#875035', [0, y + 0.084 + n * 0.295, 1.353], [1.458, 0.036, 1.422])
        for (const s of sides) {
          k.beam('#d59654', [s * 0.743, y + 0.085, 0.692], [s * 0.743, y + 0.706, 2.011], 0.046, 0.083)
          k.box(slate, [s * 0.926, y + 0.148, 0.581], [0.129, 0.453, 0.121])
          k.box(slate, [s * 0.926, y + 0.148, 2.07], [0.129, 0.453, 0.121])
          k.beam(silver, [s * 0.926, y + 0.369, 0.569], [s * 0.926, y + 0.369, 2.132], 0.094)
        }
      }
      break
    case 'touring':
      k.box(ink, [0, h + 0.036, 0.372], [1.386, 0.074, 1.506])
      k.box('#905f46', [0, h + 0.205, 0.372], [1.281, 0.28, 1.286])
      for (const s of sides) {
        k.box(ivory, [s * 0.374, h + 0.201, 0.372], [0.082, 0.316, 1.316])
        k.box('#8b5836', [s * (w + 0.012), y - 0.253, 0], [0.026, 0.222, 1.539])
        k.box('#e9b87b', [s * (w + 0.025), y - 0.168, 0], [0.026, 0.024, 1.545])
      }
      break
    case 'hatch':
      p.box('#ffffff', [0, h - 0.081, 1.082], [1.644, 0.078, 0.29])
      if (!low) k.beam(slate, [0.557, h, 0.638], [0.577, h + 0.333, 0.794], 0.019)
      break
    case 'saloon':
      k.box('#29334c', [0, h + 0.022, 0.041], [1.327, 0.017, 0.578])
      k.box(silver, [0, y, 1.852], [1.756, 0.029, 0.086])
      break
    case 'post':
    case 'ski':
    case 'timber':
    case 'survey':
      equipment(k, m, low)
      break
    case 'camper':
      k.box(ivory, [0, h + 0.073, 0.179], [1.706, 0.193, 3.476])
      k.box('#5e717b', [0, h + 0.176, 0.354], [0.834, 0.073, 0.902])
      k.box(ivory, [0, y - 0.104, 0], [w * 2 + 0.026, 0.172, l * 2 - 0.261])
      k.beam(ink, [0, y, m.cabin[0]], [0, h, m.cabin[1]], 0.059)
      if (!low) {
        k.box('#d8cda9', [0.884, h - 0.025, 0.435], [0.151, 0.146, 2.909])
        for (let i = 0; i < 4; i++) k.box(slate, [-w - 0.012, 0.505 + i * 0.084, 0.728], [0.018, 0.037, 0.477])
      }
      break
    case 'coupe':
      for (const s of sides) {
        stripe(k, m, s * 0.218, 0.219, '#ece8d9')
        k.box('#ede7d4', [s * 0.218, h + 0.021, 0.1], [0.219, 0.019, 0.614])
        k.box(ink, [s * 0.613, y + 0.107, 1.657], [0.073, 0.254, 0.177])
        if (!low) {
          p.box('#ffffff', [s * 0.944, y + 0.222, 1.717], [0.059, 0.199, 0.345])
          for (let i = 0; i < 3; i++)
            k.box(ink, [s * 1.023, 0.571, 0.519 + i * 0.087], [0.028, 0.158, 0.047], [0.406, 0, 0])
        }
      }
      k.box(ink, [0, y + 0.226, 1.717], [1.95, 0.067, 0.273])
      break
    case 'freight':
      k.box('#d7e3df', [0, 1.581, 0.823], [2.044, 0.93, 2.822])
      k.box(silver, [0, 2.041, 0.82], [2.08, 0.053, 2.86])
      for (const s of sides) {
        k.box(ivory, [s * 0.484, 1.59, 2.252], [0.89, 0.736, 0.041])
        p.box('#ffffff', [s * 1.022, 1.411, 0.82], [0.035, 0.23, 2.798])
        if (!low) {
          k.box(slate, [s * 0.196, 1.592, 2.286], [0.04, 0.702, 0.037])
          k.box(ink, [s * 0.232, 1.548, 2.319], [0.156, 0.067, 0.034])
          for (const height of [1.34, 1.858]) k.box(slate, [s * 0.866, height, 2.284], [0.148, 0.048, 0.039])
          for (let i = 0; i < 7; i++) k.box('#acbabc', [s * 1.025, 1.77, -0.341 + i * 0.392], [0.025, 0.42, 0.044])
        }
      }
      break
    case 'roadster':
      for (const s of sides) stripe(k, m, s * 0.296, 0.158, silver)
      // The open cockpit exposes the headrest, driver and steering wheel.
      k.ball('#293a51', [-0.378, y + 0.128, 0.249], [0.241, 0.223, 0.174])
      k.ball('#f5ddad', [-0.378, y + 0.419, 0.216], [0.139, 0.166, 0.155], [0, 0, 0], low ? 0 : 1)
      k.box(ink, [-0.378, y + 0.422, 0.106], [0.239, 0.072, 0.115])
      if (!low) {
        k.tube(ink, [-0.378, y + 0.132, -0.161], 0.166, 0.166, 0.033, 10, forward)
        for (const s of sides)
          k.beam('#233447', [-0.378 + s * 0.177, y + 0.176, 0.234], [-0.378 + s * 0.119, y + 0.178, -0.126], 0.093)
      }
      break
    case 'electric':
      k.box('#23344a', [0, h + 0.022, 0.069], [1.432, 0.054, 1.439])
      for (const s of sides) k.box('#52eddf', [s * 1.03, 0.381, 0], [0.022, 0.081, 1.553])
      break
    case 'service':
      k.box(slate, [0, h + 0.051, -0.111], [1.21, 0.113, 0.213])
      k.box('#ff9d16', [0, h + 0.131, -0.111], [1.307, 0.089, 0.239])
      for (const s of sides) {
        k.box('#de4d25', [s * 1.022, y - 0.181, 0], [0.046, 0.177, 1.839])
        if (!low)
          for (let i = -1; i <= 1; i++)
            k.box('#ffb526', [s * 1.044, 0.683, i * 0.286], [0.035, 0.321, 0.128], [0.49, 0, 0])
      }
      break
    case 'ranger':
      k.box('#4a4a42', [0, h, 0.324], [1.809, 0.106, 2.443])
      for (const s of sides) k.box(ink, [s * 0.683, h + 0.07, 0.338], [0.055, 0.079, 2.122])
      k.tube(ink, [0, y + 0.37, 1.934], 0.37, 0.37, 0.422, low ? 8 : 16, forward)
      k.tube(silver, [0, y + 0.37, 2.154], 0.18, 0.18, 0.047, low ? 6 : 12, forward)
      if (!low) {
        k.tube(ink, [0, y + 0.37, 2.184], 0.119, 0.119, 0.034, 10, forward)
        for (let i = 0; i < 4; i++)
          k.box(silver, [0, y + 0.37, 2.206], [0.028, 0.271, 0.026], [0, 0, (i * Math.PI) / 4])
      }
      break
  }
}
