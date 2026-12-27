import { describe, expect, it } from 'vitest'
import { concept2Protocol } from '../../src/domain/bluetooth/concept2'
import { comfortAround, laneForCadence } from '../../src/domain/game/cadence'
import { encodeRowerData, parseRowerData } from '../../src/domain/bluetooth/ftms'
import { parseHeartRate } from '../../src/domain/bluetooth/heartRate'
import { fromHex, toHex } from '../../src/domain/bluetooth/protocol'
import { FrameCorrector, quirkFor } from '../../src/domain/bluetooth/quirks'
import { Q1S_PACKETS } from './q1s-recording'
import { TelemetryHub, boatSpeed, powerFromPace } from '../../src/domain/telemetry/hub'

const view = (...b: number[]) => new DataView(Uint8Array.from(b).buffer)

describe('FTMS Rower Data', () => {
  it('decodes a hand-built packet with every field', () => {
    // flags 0x1FFE: all fields, bit 0 clear so stroke data is present
    const d = view(0xfe, 0x1f, 48, 0x2c, 0x01, 46, 0x10, 0x27, 0x00, 120, 0, 125, 0, 150, 0, 140, 0, 6, 0, 50, 0, 0x58, 0x02, 10, 131, 55, 0x2c, 0x01, 60, 0)
    const { frame, warnings } = parseRowerData(d)
    expect(warnings).toEqual([])
    expect(frame).toEqual({
      strokeRate: 24, strokeCount: 300, averageStrokeRate: 23, distance: 10000, pace: 120, averagePace: 125, power: 150,
      averagePower: 140, resistance: 6, energy: 50, heartRate: 131, elapsedTime: 300, remainingTime: 60,
    })
  })
  it('treats bit 0 as inverted', () => {
    expect(parseRowerData(view(0x04, 0, 40, 5, 0, 100, 0, 0)).frame).toEqual({ strokeRate: 20, strokeCount: 5, distance: 100 })
    expect(parseRowerData(view(0x05, 0, 100, 0, 0)).frame).toEqual({ distance: 100 })
  })
  it('reads one-byte and two-byte resistance by packet length', () => {
    expect(parseRowerData(view(0x81, 0x02, 7, 0, 99)).frame).toEqual({ resistance: 7, heartRate: 99 })
    expect(parseRowerData(view(0x81, 0x02, 7, 99)).frame).toEqual({ resistance: 7, heartRate: 99 })
  })
  it('keeps what arrived when a packet is cut short', () => {
    const { frame, warnings } = parseRowerData(view(0x2c, 0, 44, 9, 0, 1, 2))
    expect(frame).toEqual({ strokeRate: 22, strokeCount: 9 })
    expect(warnings).toHaveLength(1)
    expect(parseRowerData(view(1)).warnings).toHaveLength(1)
  })
  it('does not turn "no reading" markers into numbers', () => {
    expect(parseRowerData(view(0x09, 0x02, 0xff, 0xff, 0)).frame).toEqual({})
  })
  it('round-trips through the simulator encoder', () => {
    const frame = { strokeRate: 22.5, strokeCount: 70000 % 65536, distance: 123456, pace: 151, power: -3, resistance: 4, heartRate: 120, elapsedTime: 61 }
    expect(parseRowerData(encodeRowerData(frame)).frame).toEqual(frame)
    expect(parseRowerData(encodeRowerData({ distance: 5 })).frame).toEqual({ distance: 5 })
  })
})

describe('other parsers', () => {
  it('reads heart rate in both widths and respects skin contact', () => {
    expect(parseHeartRate(view(0, 72)).frame).toEqual({ heartRate: 72 })
    expect(parseHeartRate(view(1, 0x2c, 0x01)).frame).toEqual({ heartRate: 300 })
    expect(parseHeartRate(view(0b100, 72)).frame).toEqual({})
    expect(parseHeartRate(view(0, 0)).frame).toEqual({})
  })
  it('reads PM5 status and stroke packets', () => {
    const [c31, c32, , c35] = concept2Protocol.characteristics as [string, string, string, string]
    const a = concept2Protocol.parse(c32, view(0x10, 0x27, 0, 0xa0, 0x0f, 24, 255, 0xd4, 0x30, 0xd4, 0x30, 0, 0, 0, 0, 0, 0))
    expect(a.frame).toEqual({ elapsedTime: 100, strokeRate: 24, pace: 125, averagePace: 125 })
    expect(concept2Protocol.parse(c31, view(0, 0, 0, 0x88, 0x13, 0, ...Array(12).fill(0), 115)).frame).toMatchObject({ distance: 500, dragFactor: 115 })
    expect(concept2Protocol.parse(c35, view(0, 0, 0, 0, 0, 0, 140, 80, 160, 0, ...Array(8).fill(0), 33, 0)).frame).toMatchObject({ driveTime: 0.8, recoveryTime: 1.6, strokeCount: 33 })
  })
  it('converts hex both ways and refuses nonsense', () => {
    expect(toHex(fromHex('0x2C 00,ff')!)).toBe('2c 00 ff')
    expect(fromHex('xyz')).toBeNull()
    expect(fromHex('123')).toBeNull()
  })
})

describe('TelemetryHub', () => {
  it('leaves missing metrics out instead of reporting zero', () => {
    const hub = new TelemetryHub()
    hub.push({ strokeRate: 20, strokeCount: 1 }, 'measured', 0)
    const r = hub.read(100)
    expect(r.heartRate).toBeUndefined()
    expect(r.resistance).toBeUndefined()
    expect(r.strokeRate).toEqual({ value: 20, source: 'measured' })
  })
  it('merges a record split over several packets', () => {
    const hub = new TelemetryHub()
    hub.push({ strokeRate: 20, strokeCount: 1 }, 'measured', 0)
    hub.push({ strokeRate: 20, strokeCount: 2 }, 'measured', 1000)
    hub.push({ pace: 150 }, 'measured', 1100)
    expect(hub.read(1200)).toMatchObject({ strokeCount: { value: 2 }, pace: { value: 150, source: 'measured' }, power: { source: 'estimated' } })
  })
  it('labels estimates, and prefers a measurement', () => {
    const hub = new TelemetryHub()
    for (let i = 0; i <= 6; i++) hub.push({ strokeCount: i, distance: i * 7.5 }, 'measured', i * 3000)
    const r = hub.read(18000)
    expect(r.strokeRate).toEqual({ value: 20, source: 'estimated' })
    expect(r.pace!.source).toBe('estimated')
    expect(r.pace!.value).toBeCloseTo(200, 0)
    expect(r.power!.value).toBe(Math.round(powerFromPace(200)))
    hub.push({ power: 99 }, 'measured', 18000)
    expect(hub.read(18001).power).toEqual({ value: 99, source: 'measured' })
  })
  it('stops the boat when a machine repeats its last pace after rowing stops', () => {
    const hub = new TelemetryHub()
    hub.push({ strokeCount: 1, strokeRate: 22, pace: 140 }, 'measured', 0)
    hub.push({ strokeCount: 2, strokeRate: 22, pace: 140 }, 'measured', 2000)
    expect(boatSpeed(hub.read(3000), hub.isRowing(3000))).toBeCloseTo(3.57, 1)
    for (let t = 3000; t <= 10000; t += 1000) hub.push({ strokeCount: 2, strokeRate: 22, pace: 140 }, 'measured', t)
    expect(hub.isRowing(10000)).toBe(false)
    expect(hub.read(10000).pace).toBeUndefined()
    expect(boatSpeed(hub.read(10000), false)).toBe(0)
  })
  it('expires live values but keeps totals', () => {
    const hub = new TelemetryHub()
    hub.push({ heartRate: 110 }, 'measured', 0)
    hub.push({ distance: 50 }, 'measured', 0)
    const r = hub.read(20000)
    expect(r.heartRate).toBeUndefined()
    expect(r.distance?.value).toBe(50)
  })
  it('estimates distance from pace only when none is sent', () => {
    const hub = new TelemetryHub()
    for (let i = 0; i <= 10; i++) hub.push({ strokeCount: i, pace: 200 }, 'measured', i * 1000)
    expect(hub.read(10000).distance).toMatchObject({ source: 'estimated' })
    expect(hub.read(10000).distance!.value).toBeGreaterThan(20)
  })
})

describe('a recorded Merach Q1S', () => {
  const play = (name: string, check: (hub: TelemetryHub, t: number) => void) => {
    const hub = new TelemetryHub(), corrector = new FrameCorrector(name)
      hub.traits = quirkFor(name)?.traits ?? hub.traits
    for (const [t, hex] of Q1S_PACKETS) {
      const { frame, warnings } = parseRowerData(fromHex(hex)!)
      expect(warnings).toEqual([])
      hub.push(corrector.apply(frame, t), 'measured', t)
      check(hub, t)
    }
    return corrector
  }
  it('reads every packet, and moves the boat at the speed its distance shows', () => {
    let moved = 0, last = 0, seen = 0
    play('MRK-CRYDN-D87D', (hub, t) => {
      const r = hub.read(t)
      if (t > 9000 && t < 31500) {
        moved += boatSpeed(r, hub.isRowing(t)) * ((t - last) / 1000)
        expect(r.strokeRate).toEqual({ value: 27, source: 'measured' })
        expect(r.power).toEqual({ value: 43, source: 'measured' })
        expect(r.resistance).toBeUndefined()
        expect(r.heartRate).toBeUndefined()
        seen++
      }
      last = t
    })
    expect(seen).toBeGreaterThan(40)
    // The machine itself counted from 120 m to 170 m in this stretch.
    expect(moved).toBeGreaterThan(42)
    expect(moved).toBeLessThan(58)
  })
  it('stops within two seconds of the machine reporting rest', () => {
    play('MRK-CRYDN-D87D', (hub, t) => { if (t > 37000) expect(boatSpeed(hub.read(t), hub.isRowing(t))).toBe(0) })
  })
  /** What a Q1S sends for strokes at these moments: a rate averaged over three strokes, starting from zero, once a second. */
  const q1s = (rates: number[], check: (hub: TelemetryHub, t: number) => void) => {
    const hub = new TelemetryHub()
    hub.traits = quirkFor('MRK-CRYDN-1')!.traits
    const strokes: { at: number; rate: number }[] = []
    let at = 3000
    for (const rate of rates) { strokes.push({ at, rate }); at += 60000 / rate }
    for (let t = 0; t < at; t += 950) {
      const done = strokes.filter(s => s.at <= t), last = done.slice(-3)
      const rate = Math.floor(last.reduce((a, s) => a + s.rate, 0) / 3)
      hub.push({ strokeCount: 100 + done.length, strokeRate: rate, ...(rate ? { pace: 6000 / rate } : {}) }, 'measured', t)
      check(hub, t)
    }
  }
  it('gives a Q1S player every lane, and follows a change within four strokes', () => {
    const comfort = comfortAround(24), rates = [...Array(12).fill(24), ...Array(8).fill(28), ...Array(8).fill(24), ...Array(8).fill(20)], lanes: number[] = []
    let lane = 1
    q1s(rates, (hub, t) => { const r = hub.read(t).strokeRate; if (r && r.value > 0) lane = laneForCadence(r.value, lane, 3, comfort); lanes.push(lane) })
    // Seconds at which each new rhythm begins, plus four strokes of it.
    const at = (stroke: number) => Math.ceil((3 + rates.slice(0, stroke).reduce((a, r) => a + 60 / r, 0)) / 0.95)
    expect(new Set(lanes.slice(0, at(12)))).toEqual(new Set([1]))
    expect(new Set(lanes.slice(at(16), at(20)))).toEqual(new Set([2]))
    expect(new Set(lanes.slice(at(24), at(28)))).toEqual(new Set([1]))
    expect(new Set(lanes.slice(at(32)))).toEqual(new Set([0]))
  })
  it('does not believe the climb from zero after a rest', () => {
    const seen = new Set<number>()
    q1s(Array(10).fill(27), (hub, t) => { const r = hub.read(t).strokeRate; if (r && r.value > 0) seen.add(r.value) })
    expect([...seen]).toEqual([27])
  })
  it('finds the doubled pace by itself on an unknown machine', () => expect(play('Some Rower', () => {}).factor).toBe(2))
  it('drops the correction if a Q1S reports its pace correctly', () => {
    const c = new FrameCorrector('MRK-CRYDN-1234')
    let frame = {}
    for (let i = 0; i <= 60; i++) frame = c.apply({ strokeRate: 24, pace: 200, distance: Math.floor(i * 0.25) * 10 }, i * 1000)
    expect(frame).toMatchObject({ pace: 200 })
  })
  it('leaves a healthy machine alone', () => {
    const c = new FrameCorrector('Rower'), factors = new Set<number>()
    for (let i = 0; i <= 200; i++) { c.apply({ strokeRate: 20 + (i % 5), pace: 180 + (i % 40), distance: Math.floor(i * 2.5) }, i * 1000); factors.add(c.factor) }
    expect([...factors]).toEqual([1])
  })
})
