import { afterEach, describe, expect, it, vi } from 'vitest'
import { canIncludeInternal } from './internalAccounts'
import { buildListParams } from '@/modules/users/helpers'
import { buildListParams as buildEventParams, emptyFilters } from '@/modules/events/labels'

afterEach(() => vi.unstubAllEnvs())

describe('canIncludeInternal', () => {
  it('is true in development', () => {
    vi.stubEnv('DEV', true)
    expect(canIncludeInternal()).toBe(true)
  })
  it('is false in staging and production builds', () => {
    vi.stubEnv('DEV', false)
    expect(canIncludeInternal()).toBe(false)
  })
})

describe('internal param in list requests', () => {
  const users = { search: '', kind: null, status: null, internal: true }
  it('is sent in dev', () => {
    vi.stubEnv('DEV', true)
    expect(buildListParams(users, 1, 25).internal).toBe(1)
    expect(buildEventParams({ ...emptyFilters(), internal: true }, 1, 25).internal).toBe(1)
  })
  it('is never sent outside dev', () => {
    vi.stubEnv('DEV', false)
    expect(buildListParams(users, 1, 25)).not.toHaveProperty('internal')
    expect(buildEventParams({ ...emptyFilters(), internal: true }, 1, 25)).not.toHaveProperty('internal')
  })
})
