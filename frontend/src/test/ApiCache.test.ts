import { api, invalidateApiCache } from '../lib/api'
import { installFetch } from './fixtures'

beforeEach(() => invalidateApiCache())
afterEach(() => vi.restoreAllMocks())

describe('API request sharing and freshness', () => {
  it('shares concurrent reads and reuses a recent response', async () => {
    const { fetchMock } = installFetch([{ match: () => true, body: [] }])
    await Promise.all([api.warehouses.list(), api.warehouses.list(), api.warehouses.list()])
    await api.warehouses.list()
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('fetches fresh data after a mutation or live invalidation', async () => {
    const { fetchMock } = installFetch([{ match: () => true, body: [] }])
    await api.notifications.list()
    await api.notifications.markRead()
    await api.notifications.list()
    expect(fetchMock).toHaveBeenCalledTimes(3)
    invalidateApiCache()
    await api.notifications.list()
    expect(fetchMock).toHaveBeenCalledTimes(4)
  })

  it('keeps different users and query filters separate', async () => {
    const { fetchMock } = installFetch([{ match: () => true, body: [] }])
    localStorage.setItem('dockline.access_token', 'user-one')
    await api.bookings.list({ search: 'one' })
    await api.bookings.list({ search: 'two' })
    localStorage.setItem('dockline.access_token', 'user-two')
    await api.bookings.list({ search: 'one' })
    expect(fetchMock).toHaveBeenCalledTimes(3)
  })

  it('expires results and retries failed reads', async () => {
    const { fetchMock } = installFetch([{ match: () => true, body: [] }])
    const clock = vi.spyOn(Date, 'now').mockReturnValue(1000)
    await api.warehouses.list()
    clock.mockReturnValue(7000)
    await api.warehouses.list()
    expect(fetchMock).toHaveBeenCalledTimes(2)
    invalidateApiCache()
    installFetch([{ match: () => true, status: 503, body: {} }])
    await expect(api.warehouses.list()).rejects.toThrow()
    const retry = installFetch([{ match: () => true, body: [] }])
    await api.warehouses.list()
    expect(retry.fetchMock).toHaveBeenCalledTimes(1)
  })
})
