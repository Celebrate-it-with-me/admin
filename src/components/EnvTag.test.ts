import { describe, expect, it, vi } from 'vitest'
import { mountUi } from '@/test/mount'

const store = vi.hoisted(() => ({ user: {} as { environment?: string } }))
vi.mock('@/store/currentUser', () => ({ useCurrentUserStore: () => store }))

import EnvTag from './EnvTag.vue'

const tag = (environment?: string) => { store.user = { environment }; return mountUi(EnvTag).text() }

describe('EnvTag', () => {
  it('names the environment when it is not production', () => {
    expect(tag('staging')).toBe('STAGING')
    expect(tag('local')).toBe('LOCAL')
    expect(tag('testing')).toBe('TEST')
    expect(tag('preview')).toBe('PREVIEW')
  })
  it('shows nothing in production or without data', () => {
    expect(tag('production')).toBe('')
    expect(tag(undefined)).toBe('')
  })
})
