// 한 번 연 화면을 인터넷 없이도 다시 열게 한다. 학생의 답이나 기록은 여기에 저장하지 않는다.
// 아래 세 값은 빌드할 때 vite.config.ts가 채운다.
const BUILD = "53e1741356"
const SHELL = ["favicon.svg","assets/index-BUPX1-mh.js","assets/index-BcKVeWdf.css"] // 첫 화면에 필요한 파일
const ASSETS = ["assets/Board-s8DJvR8n.js","assets/Dots-DRHdBcQh.js","assets/FormLine-DQlm8VdP.js","assets/Stepper-pNmzpIRy.js","assets/averages-B7p7KlEN.js","assets/choicePredict-CyQEeJYs.js","assets/circles-BHniH-jA.js","assets/constructions-C3G5hoYH.js","assets/coordinate-graphs-D_7dmJdZ.js","assets/data-spread-DmxATy9S.js","assets/drawing-BYEte4gp.js","assets/exponent-laws-GkdvhWAf.js","assets/expressions-Zk0Z4KZs.js","assets/factoring-Cr9fBUUp.js","assets/index-BUPX1-mh.js","assets/index-BcKVeWdf.css","assets/inequalities-DFK6rWGL.js","assets/integers-Du65vwwp.js","assets/linear-equations-DmFPXSJk.js","assets/linear-function-BMxfrq6z.js","assets/missions-BZRhK3e0.js","assets/pi-BqL6VePN.js","assets/plane-figures-DFF4kdCW.js","assets/predict-Dps-oXxV.js","assets/prime-factorization-EQOCf7KX.js","assets/probability-DOWwa7fh.js","assets/pythagoras-BlPtvFKT.js","assets/quadratic-equations-DvoaIXRj.js","assets/quadratic-functions-BdsRjAA8.js","assets/repeating-decimals-D-_MnlFd.js","assets/roots-CQ1RM21L.js","assets/similarity-8Qfhjnxz.js","assets/simultaneous-equations-CkB6Nh0i.js","assets/solid-figures-ChvEg-9s.js","assets/square-roots-Dcr9xAES.js","assets/stages-CeIfNcNj.js","assets/tiles-Clgx0nRV.js","assets/triangle-B7AQMkwk.js","assets/triangles-quadrilaterals-K-GueQQ6.js","assets/trigonometric-ratios-9y5ynfak.js"] // 단원별 파일까지 포함한 전체 목록

const PREFIX = 'mathlab-'
const CACHE = PREFIX + BUILD
const scopeUrl = (path) => new URL(path, self.registration.scope).href
const known = new Set([...SHELL, ...ASSETS].map(scopeUrl))
/** assets/unit-AbCd1234.js → assets/unit.js : 새로 배포해도 같은 단원인지 알아본다. */
const baseName = (url) => url.replace(/-[\w-]{8}(\.\w+)$/, '$1')

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE)
      await cache.addAll(['./', ...SHELL].map((path) => new Request(scopeUrl(path), { cache: 'no-cache' })))

      // 이전 버전에서 열어 본 단원은 새 버전도 미리 받아, 업데이트 뒤에도 인터넷 없이 열리게 한다.
      const opened = new Set()
      for (const name of await caches.keys()) {
        if (!name.startsWith(PREFIX) || name === CACHE) continue
        for (const request of await (await caches.open(name)).keys()) opened.add(baseName(request.url))
      }
      const again = [...known].filter((url) => opened.has(baseName(url)))
      await Promise.allSettled(again.map((url) => cache.add(url)))

      // 기다리지 않고 새 버전으로 바꾼다. 그러지 않으면 탭을 닫을 때까지 인터넷 없이는 옛 화면이 열린다.
      await self.skipWaiting()
    })(),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys()) {
        if (name.startsWith(PREFIX) && name !== CACHE) await caches.delete(name)
      }
      await self.clients.claim()
    })(),
  )
})

// 서비스 워커가 준비되기 전에 페이지가 먼저 받은 단원 파일을 뒤늦게 보관한다.
self.addEventListener('message', (event) => {
  if (event.data?.type !== 'keep') return
  const urls = event.data.urls.filter((url) => known.has(url))
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE)
      await Promise.allSettled(urls.map(async (url) => (await cache.match(url)) ?? cache.add(url)))
    })(),
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return

  if (request.mode === 'navigate') {
    event.respondWith(networkFirst(request))
  } else if (known.has(request.url)) {
    event.respondWith(cacheFirst(request))
  }
})

/** 인터넷이 되면 최신 화면을, 3초 안에 답이 없으면 보관한 화면을 연다. */
async function networkFirst(request) {
  try {
    const response = await fetch(request, { signal: AbortSignal.timeout(3000) })
    if (response.ok) return response
    throw new Error('bad response')
  } catch {
    const cached = await (await caches.open(CACHE)).match(scopeUrl('./'))
    return cached ?? Response.error()
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(CACHE)
  const cached = await cache.match(request.url)
  if (cached) return cached
  const response = await fetch(request)
  if (response.ok) await cache.put(request.url, response.clone())
  return response
}
