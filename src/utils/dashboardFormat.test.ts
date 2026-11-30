import { describe, expect, it } from 'vitest'
import { ago, deltaOf, formatClock, formatCount, formatDay, formatDayTime, formatPercent, plural } from './dashboardFormat'

const pair = (value: number, previous: number) => ({ value, previous, change: value - previous })

describe('dashboardFormat', () => {
  it('formats counts and percentages in Spanish with a non-breaking space', () => {
    expect(formatCount(6420)).toBe('6,420')
    expect(formatCount(Number.NaN)).toBe('0')
    expect(formatPercent(57.6)).toBe('58 %')
  })

  it('pluralises', () => {
    expect(plural(1, 'pendiente', 'pendientes')).toBe('1 pendiente')
    expect(plural(0, 'pendiente', 'pendientes')).toBe('0 pendientes')
    expect(plural(1200, 'pendiente', 'pendientes')).toBe('1,200 pendientes')
  })

  describe('deltaOf', () => {
    it('is "Nuevo" without a previous value and nothing when both are zero (D5)', () => {
      expect(deltaOf(pair(5, 0))?.text).toBe('Nuevo')
      expect(deltaOf(pair(0, 0))).toBeNull()
    })
    it('rounds the change and picks the tone', () => {
      expect(deltaOf(pair(118, 100))).toMatchObject({ text: '+18 %', tone: 'good', direction: 'up' })
      expect(deltaOf(pair(98, 100))).toMatchObject({ text: '−2 %', tone: 'bad', direction: 'down' })
      expect(deltaOf(pair(100, 100))).toMatchObject({ text: '0 %', tone: 'neutral', direction: 'flat' })
    })
    it('flips the tone when less is better (refunds): going down is green', () => {
      expect(deltaOf(pair(98, 100), true)?.tone).toBe('good')
      expect(deltaOf(pair(120, 100), true)?.tone).toBe('bad')
    })
  })

  describe('dates', () => {
    it('writes the day in the event zone, without commas, dots or "de"', () => {
      // 2026-12-06 00:30 UTC is still Saturday the 5th in New York.
      expect(formatDay('2026-12-06T00:30:00Z', 'America/New_York')).toBe('sáb 5 dic')
      expect(formatDay('2026-12-06T00:30:00Z', 'UTC')).toBe('dom 6 dic')
    })
    it('falls back to the browser zone for a missing or unknown zone and to empty for a bad date', () => {
      expect(formatDay('2026-12-05T18:00:00Z', 'Nope/Zone')).not.toBe('')
      expect(formatDay('2026-12-05T18:00:00Z', null)).not.toBe('')
      expect(formatDay('garbage')).toBe('')
      expect(formatDayTime('garbage')).toBe('')
    })
    it('adds the time for tooltips', () => {
      expect(formatDayTime('2026-12-05T23:00:00Z', 'America/New_York')).toMatch(/^sáb 5 dic, 6:00/)
    })
    it('formats the clock and ignores a bad date', () => {
      expect(formatClock('2026-11-30T01:58:00Z')).toMatch(/\d{1,2}:58/)
      expect(formatClock('x')).toBe('')
    })
  })

  it('says how long ago', () => {
    const now = new Date('2026-11-29T20:00:00Z').getTime()
    expect(ago('2026-11-29T19:30:00Z', now)).toBe('menos de 1 h')
    expect(ago('2026-11-29T14:00:00Z', now)).toBe('6 h')
    expect(ago('2026-11-25T20:00:00Z', now)).toBe('4 días')
    expect(ago('nope', now)).toBe('menos de 1 h')
  })
})
