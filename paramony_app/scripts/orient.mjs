// Brute-force search for a THREE.Euler formula that makes Agisoft 360 panoramas level
// AND oriented with the heading (image center faces the travel/course direction).
// World is Z-up (Potree).

const d2r = (d) => (d * Math.PI) / 180

function makeR(order, x, y, z) {
  const a = Math.cos(x), b = Math.sin(x)
  const c = Math.cos(y), d = Math.sin(y)
  const e = Math.cos(z), f = Math.sin(z)
  const te = new Array(16).fill(0)
  te[15] = 1
  if (order === 'XYZ') {
    const ae = a * e, af = a * f, be = b * e, bf = b * f
    te[0] = c * e; te[4] = -c * f; te[8] = d
    te[1] = af + be * d; te[5] = ae - bf * d; te[9] = -b * c
    te[2] = bf - ae * d; te[6] = be + af * d; te[10] = a * c
  } else if (order === 'ZYX') {
    const ae = a * e, af = a * f, be = b * e, bf = b * f
    te[0] = c * e; te[4] = be * d - af; te[8] = ae * d + bf
    te[1] = c * f; te[5] = bf * d + ae; te[9] = af * d - be
    te[2] = -d; te[6] = b * c; te[10] = a * c
  } else if (order === 'ZXY') {
    const ce = c * e, cf = c * f, de = d * e, df = d * f
    te[0] = ce - df * b; te[4] = -a * f; te[8] = cf + de * b
    te[1] = ce * b + df; te[5] = a * e; te[9] = cf * b - de
    te[2] = -a * d; te[6] = b; te[10] = a * c
  } else if (order === 'YXZ') {
    const ce = c * e, cf = c * f, de = d * e, df = d * f
    te[0] = ce + df * b; te[4] = de * b - cf; te[8] = a * d
    te[1] = a * f; te[5] = a * e; te[9] = -b
    te[2] = cf * b - de; te[6] = df + ce * b; te[10] = a * c
  } else if (order === 'YZX') {
    const ac = a * c, ad = a * d, bc = b * c, bd = b * d
    te[0] = c * e; te[4] = bd - ac * f; te[8] = bc * f + ad
    te[1] = c * f; te[5] = bd * f + ac; te[9] = bc - ad * f
    te[2] = -d; te[6] = b * e; te[10] = a * e
  } else {
    const ac = a * c, ad = a * d, bc = b * c, bd = b * d
    te[0] = c * e; te[4] = -f; te[8] = d * e
    te[1] = ac * f + bd; te[5] = a * e; te[9] = ad * f - bc
    te[2] = bc * f - ad; te[6] = b * e; te[10] = ac + bd * f
  }
  return te
}

function apply(te, v) {
  return [
    te[0] * v[0] + te[4] * v[1] + te[8] * v[2],
    te[1] * v[0] + te[5] * v[1] + te[9] * v[2],
    te[2] * v[0] + te[6] * v[1] + te[10] * v[2],
  ]
}

const CENTER = [1, 0, 0]
const UP = [0, 1, 0]
const RIGHT = [0, 0, 1]

const samples = [
  { course: 109.321593, pitch: 88.268076, roll: -175.67647 },
  { course: 106.198880, pitch: 88.361477, roll: -178.916121 },
  { course: 285.380594, pitch: 89.207790, roll: 0.0 },
  { course: 240.531458, pitch: 89.103568, roll: -41.243663 },
  { course: 79.886874, pitch: 88.816808, roll: 154.361832 },
]

const ORDERS = ['XYZ', 'ZYX', 'ZXY', 'YXZ', 'YZX', 'XZY']
const SOURCES = ['course', 'pitch', 'roll']
const SIGNS = [1, -1]
const OFFSETS = [0, 90, -90]

function angleFor(src, sign, off, s) {
  return d2r(sign * s[src] + off)
}

function spread(angles) {
  const r = angles.map((a) => d2r(a))
  const sx = r.reduce((s, a) => s + Math.cos(a), 0)
  const sy = r.reduce((s, a) => s + Math.sin(a), 0)
  const mean = Math.atan2(sy, sx)
  let m = 0
  for (const a of r) {
    let diff = a - mean
    while (diff > Math.PI) diff -= 2 * Math.PI
    while (diff < -Math.PI) diff += 2 * Math.PI
    m = Math.max(m, Math.abs(diff))
  }
  return (m * 180) / Math.PI
}

let matches = []
for (const order of ORDERS) {
  for (const s0 of SOURCES) for (const g0 of SIGNS) for (const o0 of OFFSETS)
    for (const s1 of SOURCES) for (const g1 of SIGNS) for (const o1 of OFFSETS)
      for (const s2 of SOURCES) for (const g2 of SIGNS) for (const o2 of OFFSETS) {
        let ok = true
        const minAZ = []
        const sumAZ = []
        for (const s of samples) {
          const te = makeR(order, angleFor(s0, g0, o0, s), angleFor(s1, g1, o1, s), angleFor(s2, g2, o2, s))
          const up = apply(te, UP)
          const c = apply(te, CENTER)
          if (up[2] < 0.99 || Math.abs(c[2]) > 0.02) { ok = false; break }
          const az = (Math.atan2(c[1], c[0]) * 180) / Math.PI
          minAZ.push(az - s.course)
          sumAZ.push(az + s.course)
        }
        if (!ok) continue
        const sMin = spread(minAZ)
        const sSum = spread(sumAZ)
        const best = Math.min(sMin, sSum)
        if (best < 4) {
          matches.push({ order, s0, g0, o0, s1, g1, o1, s2, g2, o2, best, mode: sMin <= sSum ? '-' : '+' })
        }
      }
}

matches.sort((a, b) => a.best - b.best)
console.log(`level+heading matches: ${matches.length}`)
const f = (s, g, o) => `${g < 0 ? '-' : ''}${s}${o ? (o > 0 ? '+' + o : o) : ''}`
for (const m of matches.slice(0, 60)) {
  console.log(`order=${m.order} x=(${f(m.s0, m.g0, m.o0)}) y=(${f(m.s1, m.g1, m.o1)}) z=(${f(m.s2, m.g2, m.o2)}) spread=${m.best.toFixed(2)} az${m.mode}course`)
}
