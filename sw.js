/* 순공코치 v15.3 PWA 서비스워커 — 앱 껍데기(HTML·매니페스트·아이콘·코치 음성)만 오프라인 캐시.
   © 입시 마인드코치 (순공코치) · 무단 복제 및 상업적 재배포 금지
   카메라 AI 모델(CDN)·자동 전송(api.telegram.org)은 캐시하지 않고 그대로 네트워크로 보냅니다.
   (v13: 외부 출처 요청은 fetch 핸들러에서 바로 통과 — MediaPipe CDN·WASM·모델 로딩을 가로채지 않음
    v14.2: 캐시명 sungong-coach-v14-2 · 화면 이동은 no-cache 재검증으로 항상 최신 HTML 반영
    v15: 캐시명 sungong-coach-v15 · 출석 도장표·공부 일정표 추가
    v15.1: 캐시명 sungong-coach-v151 · 🔋 절전(화면 어둡게) 모드 추가
    v15.2: 캐시명 sungong-coach-v152 · 🗣️ 코치 음성 안내(audio/*.mp3) 프리캐시 추가
    v15.3: 캐시명 sungong-coach-v153 · 📸 오늘의 순공 인증 카드(Canvas 4:5 · ON/OFF · PNG 저장 · 공유) 추가) */
const CACHE_NAME = "sungong-coach-v153";
const PRECACHE = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./manifest-v11.webmanifest",
  "./icon-v11-192.png",
  "./icon-v11-512.png",
  "./audio/start.mp3",
  "./audio/drowsy.mp3",
  "./audio/posture.mp3",
  "./audio/away.mp3",
  "./audio/goal.mp3"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  let url;
  try { url = new URL(req.url); } catch (e) { return; }
  // 다른 출처(MediaPipe CDN, 텔레그램 API 등)는 서비스워커가 가로채지 않음
  if (url.origin !== self.location.origin) return;

  // 화면 이동(navigation): 네트워크 우선(HTTP 캐시 no-cache 재검증), 실패하면 캐시된 index.html
  // 앱 셸(/, /index.html) 이동만 index.html 캐시에 반영 — 소개 페이지(intro.html) 등 다른 문서가 앱 오프라인 캐시를 덮지 않게 함
  const isAppShell = url.pathname.endsWith("/") || url.pathname.endsWith("/index.html");
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req, { cache: "no-cache" })
        .then((res) => {
          if (isAppShell && res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put("./index.html", copy));
          }
          return res;
        })
        .catch(() => caches.match("./index.html").then((hit) => hit || caches.match("./")))
    );
    return;
  }

  // 같은 출처 정적 자산: 캐시 우선, 없으면 네트워크 후 캐시 저장
  event.respondWith(
    caches.match(req).then((hit) => {
      if (hit) return hit;
      return fetch(req).then((res) => {
        if (res && res.ok && res.type === "basic") {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
        }
        return res;
      });
    })
  );
});
