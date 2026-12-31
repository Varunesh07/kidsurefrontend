import test from 'node:test'
import assert from 'node:assert/strict'
import { AxiosError } from 'axios'
import api, { startSession, clearSession, refreshSession, logoutSession } from '../src/api/axios.js'

const values = new Map()
globalThis.localStorage = {
  getItem: key => values.get(key) ?? null,
  setItem: (key, value) => values.set(key, String(value)),
  removeItem: key => values.delete(key),
}
globalThis.window = { location: { pathname: '/login', hostname: 'localhost', href: '/login' } }
const ok = (config, data = {}) => ({ config, data, status: 200, statusText: 'OK', headers: {} })
function expired(config) {
  throw new AxiosError('Expired', 'ERR_BAD_REQUEST', config, null, {
    config, status: 401, data: { code: 'TOKEN_EXPIRED' },
  })
}
function defer() {
  let resolve
  const promise = new Promise(r => { resolve = r })
  return { promise, resolve }
}

test('actual Axios refresh coordination', async t => {
  await t.test('bootstrap and concurrent expired requests share one refresh', async () => {
    startSession('old')
    let refreshes = 0
    const gate = defer(), started = defer()
    const seen = []
    api.defaults.adapter = async config => {
      if (config.url.endsWith('/refresh')) {
        refreshes++
        started.resolve()
        await gate.promise
        return ok(config, { accessToken: 'fresh' })
      }
      if (config.headers.get('Authorization') === 'Bearer old') expired(config)
      seen.push(config.headers.get('Authorization'))
      return ok(config)
    }
    const bootstrap = refreshSession()
    await started.promise
    const requests = Array.from({ length: 5 }, (_, index) => api.get('/request/' + index))
    await new Promise(resolve => setImmediate(resolve))
    gate.resolve()
    await Promise.all([bootstrap, ...requests])
    assert.equal(refreshes, 1)
    assert.equal(seen.length, 5)
    assert.ok(seen.every(header => header === 'Bearer fresh'))
  })

  await t.test('late expiration response reuses current token', async () => {
    startSession('old')
    let refreshes = 0
    const gate = defer(), entered = defer()
    api.defaults.adapter = async config => {
      if (config.url.endsWith('/refresh')) {
        refreshes++
        return ok(config, { accessToken: 'fresh' })
      }
      if (config.headers.get('Authorization') === 'Bearer old') {
        if (config.url === '/late') { entered.resolve(); await gate.promise }
        expired(config)
      }
      return ok(config)
    }
    const late = api.get('/late')
    await entered.promise
    await api.get('/fast')
    gate.resolve()
    await late
    assert.equal(refreshes, 1)
  })

  for (const mode of ['network', 'unauthorized', 'missing token']) {
    await t.test('failed refresh rejects all waiters: ' + mode, async () => {
      startSession('old')
      const gate = defer()
      let refreshes = 0
      api.defaults.adapter = async config => {
        if (config.url.endsWith('/refresh')) {
          refreshes++
          await gate.promise
          if (mode === 'unauthorized') expired(config)
          if (mode === 'network') throw new AxiosError('Network', 'ERR_NETWORK', config)
          return ok(config, {})
        }
        expired(config)
      }
      const requests = Promise.allSettled([api.get('/a'), api.get('/b'), api.get('/c')])
      await new Promise(resolve => setImmediate(resolve))
      gate.resolve()
      const results = await requests
      assert.equal(refreshes, 1)
      assert.ok(results.every(result => result.status === 'rejected'))
      assert.equal(localStorage.getItem('token'), null)
      api.defaults.adapter = async config => {
        assert.ok(!config.headers.has('Authorization'))
        return ok(config)
      }
      await api.get('/after-failure', { headers: { Authorization: 'Bearer stale' } })
    })
  }

  await t.test('logout waits for refresh cookie and discards late results; next login works', async () => {
    startSession('old')
    const gate = defer(), entered = defer()
    const events = []
    api.defaults.adapter = async config => {
      if (config.url.endsWith('/refresh')) {
        events.push('refresh started')
        entered.resolve()
        await gate.promise
        events.push('refresh response')
        return ok(config, { accessToken: 'fresh' })
      }
      if (config.url.endsWith('/logout')) {
        assert.equal(localStorage.getItem('token'), null)
        assert.ok(!config.headers.has('Authorization'))
        events.push('logout sent')
        return ok(config)
      }
      if (config.url === '/old-request') expired(config)
      if (config.url === '/after-logout') assert.ok(!config.headers.has('Authorization'))
      if (config.url === '/new-login') assert.equal(config.headers.get('Authorization'), 'Bearer new-session')
      return ok(config)
    }
    const pending = Promise.allSettled([api.get('/old-request'), api.get('/old-request')])
    await entered.promise
    const logout = logoutSession()
    assert.equal(localStorage.getItem('token'), null)
    assert.deepEqual(events, ['refresh started'])
    await assert.rejects(refreshSession())
    gate.resolve()
    await logout
    assert.ok((await pending).every(result => result.status === 'rejected'))
    assert.deepEqual(events, ['refresh started', 'refresh response', 'logout sent'])
    assert.equal(localStorage.getItem('token'), null)
    await api.get('/after-logout', { headers: { Authorization: 'Bearer stale' } })
    startSession('new-session')
    await api.get('/new-login')
  })

  await t.test('retry is bounded even when replay gets another expired response', async () => {
    startSession('old')
    let refreshes = 0, calls = 0
    api.defaults.adapter = async config => {
      if (config.url.endsWith('/refresh')) {
        refreshes++
        return ok(config, { accessToken: 'fresh' })
      }
      calls++
      expired(config)
    }
    await assert.rejects(api.get('/always-expired'))
    assert.equal(refreshes, 1)
    assert.equal(calls, 2)
    assert.equal(localStorage.getItem('token'), null)
  })

  await t.test('explicit cleanup removes default and supplied stale bearer credentials', async () => {
    startSession('old')
    api.defaults.headers.common.Authorization = 'Bearer stale-default'
    clearSession()
    api.defaults.adapter = async config => {
      assert.ok(!config.headers.has('Authorization'))
      return ok(config)
    }
    await api.get('/logged-out')
    await api.get('/logged-out', { headers: { Authorization: 'Bearer stale-explicit' } })
    delete api.defaults.headers.common.Authorization
  })
})
