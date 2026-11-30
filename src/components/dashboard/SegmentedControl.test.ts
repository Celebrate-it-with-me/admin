import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import SegmentedControl from './SegmentedControl.vue'

const options = [{ value: 7, label: '7 días' }, { value: 30, label: '30 días' }]

describe('SegmentedControl', () => {
  it('is a labelled group of toggle buttons with the current one pressed', () => {
    const w = mount(SegmentedControl, { props: { modelValue: 30, options, label: 'Periodo' } })
    expect(w.attributes('role')).toBe('group')
    expect(w.attributes('aria-label')).toBe('Periodo')
    expect(w.findAll('button').map(b => b.attributes('aria-pressed'))).toEqual(['false', 'true'])
  })
  it('emits the chosen value', async () => {
    const w = mount(SegmentedControl, { props: { modelValue: 30, options, label: 'Periodo', size: 'sm' } })
    await w.findAll('button')[0].trigger('click')
    expect(w.emitted('update:modelValue')).toEqual([[7]])
    expect(w.classes()).toContain('seg--sm')
  })
})
