// 한 번 연 화면을 인터넷 없이도 다시 열게 한다. 학생의 답이나 기록은 여기에 저장하지 않는다.
// 아래 세 값은 빌드할 때 vite.config.ts가 채운다.
const BUILD = "fd40e1c992"
const SHELL = ["favicon.svg","assets/index-kWVT9EAY.js","assets/index-D5goKJI9.css"] // 첫 화면에 필요한 파일
const ASSETS = ["assets/Board-ncm1pXks.js","assets/Dots-HAGJr2ww.js","assets/FormLine-Beuwasc9.js","assets/Stepper-DgOCTugS.js","assets/Teacher-Vz8TW30T.js","assets/averages-BdDfQ1hQ.js","assets/choicePredict-aMqtqDAR.js","assets/circles-CB8krQ-n.js","assets/constructions-C2TkxNb5.js","assets/coordinate-graphs-D3LKnTMU.js","assets/data-spread-hI4WrmZK.js","assets/drawing-B3oxNxIp.js","assets/explain-1cpV7Nl5.js","assets/exponent-laws-Dzqobk9t.js","assets/expressions-YUQA8CUs.js","assets/factoring-D5H1pcPa.js","assets/figures-Cl3Z9alW.js","assets/index-D5goKJI9.css","assets/index-kWVT9EAY.js","assets/inequalities-DJf_iR8J.js","assets/integers-CLj2pBkt.js","assets/linear-equations-CfVsfoG4.js","assets/linear-function-LQ-_gbJD.js","assets/math-DHhyl1cL.js","assets/missions-ygSBIuVZ.js","assets/more-C6IEYcsa.js","assets/more-CPC7nGx5.js","assets/more-DQoz0_2q.js","assets/more-sWDWcvPM.js","assets/pi-BqL6VePN.js","assets/plane-figures-BL6mlGZR.js","assets/predict-BpaFHtXj.js","assets/prime-factorization-u6zS2Uix.js","assets/probability-6F7d1mLM.js","assets/pythagoras-DrFqh_aZ.js","assets/quadratic-equations-CNwYF_g5.js","assets/quadratic-functions-D_bw6A3T.js","assets/repeating-decimals-CKdcLMCp.js","assets/roots-CQ1RM21L.js","assets/similarity-Df5L04QA.js","assets/simultaneous-equations-BL1I-cor.js","assets/solid-figures-DhIRfWSU.js","assets/square-roots-yTvoplVI.js","assets/stages-BdtErVeP.js","assets/tiles-CxOIqh0x.js","assets/triangle-Dy0f-L-r.js","assets/triangles-quadrilaterals-BH65VanV.js","assets/trigonometric-ratios-D8dOlHfC.js"] // 단원별 파일까지 포함한 전체 목록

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
