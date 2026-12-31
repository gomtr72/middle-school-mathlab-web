// 한 번 연 화면을 인터넷 없이도 다시 열게 한다. 학생의 답이나 기록은 여기에 저장하지 않는다.
// 아래 세 값은 빌드할 때 vite.config.ts가 채운다.
const BUILD = "5e326b8757"
const SHELL = ["favicon.svg","assets/index-4Wf2jUSX.js","assets/index-B8T2d1FD.css"] // 첫 화면에 필요한 파일
const ASSETS = ["assets/Board-CZ075bVd.js","assets/Dots-BF5ZJjUF.js","assets/FormLine-Cu-hWgaS.js","assets/Stepper-B59dpceW.js","assets/averages-CffGw3ht.js","assets/choicePredict-C6xJzy_1.js","assets/circles-hfmq8YG5.js","assets/constructions-DMtGXe5a.js","assets/coordinate-graphs-Dm6HvjQD.js","assets/data-spread-b7b9B5id.js","assets/drawing-BvyZBdE9.js","assets/exponent-laws-Ceskhc-P.js","assets/expressions-BevnvD5C.js","assets/factoring-B1jWcyw2.js","assets/index-4Wf2jUSX.js","assets/index-B8T2d1FD.css","assets/inequalities-CeQSIqoh.js","assets/integers-BabN8deG.js","assets/linear-equations-C5Vtz0NC.js","assets/linear-function-BOCI_GZd.js","assets/missions-Czk3ltpn.js","assets/pi-BqL6VePN.js","assets/plane-figures-CjPiXdJh.js","assets/predict-Dohf8-6a.js","assets/prime-factorization-DxoeG5gl.js","assets/probability-1823rhBN.js","assets/pythagoras-C0eu1D3e.js","assets/quadratic-equations-DdwzwzwA.js","assets/quadratic-functions-DVySxoid.js","assets/repeating-decimals-UZ0oi8Dq.js","assets/roots-CQ1RM21L.js","assets/similarity-B7Icx4tD.js","assets/simultaneous-equations-fRTAK-ws.js","assets/solid-figures-txEn5Yol.js","assets/square-roots-CmE5vSt2.js","assets/stages-DFK0Pog7.js","assets/tiles-MECLrUaR.js","assets/triangle-wfLjweZ_.js","assets/triangles-quadrilaterals-vK5sskab.js","assets/trigonometric-ratios-QlvowbEn.js"] // 단원별 파일까지 포함한 전체 목록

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
