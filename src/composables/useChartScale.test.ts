import { describe, expect, it } from 'vitest'
import { compact, niceScale, shortDate } from './useChartScale'

describe('niceScale', () => {
  it('rounds the top to a nice step', () => {
    expect(niceScale(18)).toEqual({ top: 20, values: [0, 5, 10, 15, 20] })
    expect(niceScale(0)).toEqual({ top: 4, values: [0, 1, 2, 3, 4] })
    
  })
  it('keeps every tick a whole number for counts (no 0.3, 0.5, 0.8)', () => {
    for (const max of [1, 2, 3, 4, 7, 11, 26, 130]) {
      const { values, top } = niceScale(max, 4, true)
      expect(values.every(Number.isInteger)).toBe(true)
      expect(top).toBeGreaterThanOrEqual(max)
    }
    expect(niceScale(3, 4, true).values).toEqual([0, 1, 2, 3, 4])
    expect(niceScale(1, 3, true).values).toEqual([0, 1, 2, 3])
  })
  it('without the flag small maxima do get fractional ticks', () => {
    expect(niceScale(1, 4).values.some(v => !Number.isInteger(v))).toBe(true)
  })
})

describe('formatters', () => {
  it('writes short dates and compact numbers', () => {
    expect(shortDate('2026-11-05')).toBe('5 nov')
    expect(compact(950)).toBe('950')
    expect(compact(12500)).toMatch(/12[,.]5\s?(mil|K)/i)
  })
})
