// 한 번 연 화면을 인터넷 없이도 다시 열게 한다. 학생의 답이나 기록은 여기에 저장하지 않는다.
// 아래 세 값은 빌드할 때 vite.config.ts가 채운다.
const BUILD = "69c7de1740"
const SHELL = ["favicon.svg","assets/index-g64hmhEz.js","assets/index-BcKVeWdf.css"] // 첫 화면에 필요한 파일
const ASSETS = ["assets/Board-Dthb-HVA.js","assets/Dots-BMq8jw8e.js","assets/FormLine-iB6XS5W6.js","assets/Stepper-D3zp-Qsa.js","assets/averages-DDdIlKIk.js","assets/choicePredict-QGVqdix5.js","assets/circles-o1-Tes00.js","assets/constructions-DE18wx2-.js","assets/coordinate-graphs-BcMrhAFH.js","assets/data-spread-HRrek6m7.js","assets/drawing-BlYshYtD.js","assets/exponent-laws-UFeXoegN.js","assets/expressions-C_D5YehS.js","assets/factoring-DrPLyzPy.js","assets/index-BcKVeWdf.css","assets/index-g64hmhEz.js","assets/inequalities-DPQqftGt.js","assets/integers-2I3pMzlU.js","assets/linear-equations-C8rZJRQY.js","assets/linear-function--CsEXV-o.js","assets/missions-BDOawkw6.js","assets/pi-BqL6VePN.js","assets/plane-figures-BJv9J2xz.js","assets/predict-aptydTPr.js","assets/prime-factorization-CzBUuivp.js","assets/probability-BBdT7LVU.js","assets/pythagoras-B36hxZur.js","assets/quadratic-equations-CZ_IJATS.js","assets/quadratic-functions-BcmEg87A.js","assets/repeating-decimals-Dzk5nC03.js","assets/roots-CQ1RM21L.js","assets/similarity-fEdxMTzu.js","assets/simultaneous-equations-Ds8zwcsF.js","assets/solid-figures-BuK__qpV.js","assets/square-roots-DYinNWii.js","assets/stages-C0DXkj5B.js","assets/tiles-BakSUlv0.js","assets/triangle-CtJl5nH_.js","assets/triangles-quadrilaterals-D6ZsfqA7.js","assets/trigonometric-ratios-B7hGNZ3q.js"] // 단원별 파일까지 포함한 전체 목록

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
