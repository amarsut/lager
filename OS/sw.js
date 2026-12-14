// sw.js (AutoGrid Unified Core: Offline + Push)
importScripts('https://www.gstatic.com/firebasejs/9.6.1/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/9.6.1/firebase-messaging-compat.js');

const CACHE_NAME = 'autogrid-os-v8';

const ASSETS_TO_CACHE = [
  './',
  './index.html',
  './style.css',
  './calendar.css',
  './manifest.json',
  './config.js',
  './systemBriefing.js',
  './settings.js',
  './reference.js',
  './chat.js',
  './supply.js',
  './garage.js',
  './lager.js',
  './dashboard.js',
  './calendar.js',
  './newJob.js',
  './prognos.js',
  './customers.js',
  './fleet.js',
  './statistics.js',
  './systemRadar.js',
  './spotlight.js',
  './games.js',
  './app.js',
  
  // Tredjepartsbibliotek
  'https://cdn.tailwindcss.com',
  'https://unpkg.com/react@18/umd/react.production.min.js',
  'https://unpkg.com/react-dom@18/umd/react-dom.production.min.js',
  'https://unpkg.com/@babel/standalone/babel.min.js',
  'https://unpkg.com/lucide@latest',
  'https://cdn.jsdelivr.net/npm/fullcalendar@6.1.10/index.global.min.js',
  
  // Firebase SDKs
  'https://www.gstatic.com/firebasejs/9.6.1/firebase-app-compat.js',
  'https://www.gstatic.com/firebasejs/9.6.1/firebase-auth-compat.js',
  'https://www.gstatic.com/firebasejs/9.6.1/firebase-firestore-compat.js',
  'https://www.gstatic.com/firebasejs/9.6.1/firebase-storage-compat.js',
  'https://www.gstatic.com/firebasejs/9.6.1/firebase-messaging-compat.js'
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      // Promise.allSettled gör att installationen INTE avbryts om en enda CDN-länk svajar
      return Promise.allSettled(
        ASSETS_TO_CACHE.map(url => {
          if (url.startsWith('http')) {
            return fetch(new Request(url, { mode: 'no-cors' })).then(res => cache.put(url, res));
          }
          return cache.add(url);
        })
      );
    })
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          if (cacheName !== CACHE_NAME) {
            return caches.delete(cacheName);
          }
        })
      );
    }).then(() => clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const url = event.request.url;
  // 1. Släpp igenom Firestore/Auth/API-anrop, men INTE gstatic.com/firebasejs (som ska cachas!)
  if (
      url.includes('firestore.googleapis.com') || 
      url.includes('identitytoolkit.googleapis.com') ||
      url.includes('securetoken.googleapis.com') ||
      url.includes('fcmregistrations.googleapis.com') ||
      url.includes('smhi.se')
  ) {
    return; 
  }

  if (event.request.method !== 'GET') return;

  event.respondWith(
    // MAGIN: ignoreSearch: true ignorerar ?homescreen=1 och liknande parametrar
    caches.match(event.request, { ignoreSearch: true }).then((cachedResponse) => {
      
      // 2. Returnera cachen omedelbart utan att blockera eller konkurrera om nätverk/cache vid reload
      if (cachedResponse) {
        if (event.request.mode !== 'navigate') {
          fetch(event.request).then((networkResponse) => {
            if (networkResponse && (networkResponse.ok || networkResponse.type === 'opaque')) {
              caches.open(CACHE_NAME).then((cache) => {
                cache.put(event.request, networkResponse.clone());
              });
            }
          }).catch(() => {});
        }
        return cachedResponse;
      }

      const fetchPromise = fetch(event.request).then((networkResponse) => {
        if (networkResponse && (networkResponse.ok || networkResponse.type === 'opaque')) {
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, networkResponse.clone());
          });
        }
        return networkResponse;
      }).catch(() => {
        // Tyst felhantering när vi är offline
      });

      // 3. Om den inte fanns i cachen, vänta på nätverket
      return fetchPromise.then(response => {
        if (response) return response;
        
        // 4. ULTIMAT FALLBACK: Om nätverket är dött och appen ber om en ny vy/sida, tvinga fram index.html
        const acceptHeader = event.request.headers.get('accept') || '';
        if (event.request.mode === 'navigate' || acceptHeader.includes('text/html')) {
          return caches.match('./index.html', { ignoreSearch: true });
        }
      });
    })
  );
});

// --- FIREBASE CLOUD MESSAGING (PUSH-NOTISER) ---
if (!firebase.apps.length) {
  firebase.initializeApp({
    apiKey: "AIzaSyDwCQkUl-je3L3kF7EuxRC6Dm6Gw2N0nJw",
    authDomain: "planerare-f6006.firebaseapp.com",
    projectId: "planerare-f6006",
    storageBucket: "planerare-f6006.firebasestorage.app",
    messagingSenderId: "360462069749",
    appId: "1:360462069749:web:c754879f3f75d5ef3cbabc"
  });
}

const messaging = firebase.messaging();

messaging.onBackgroundMessage((payload) => {
  const d = payload.data || {};
  const title = d.title || 'Chatt';
  const body = d.body || 'Nytt meddelande';
  const isCritical = d.critical === 'true';
  const isAndroid = /Android/i.test(self.navigator?.userAgent || '');

  const options = {
    body,
    ...(isAndroid ? { icon: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=' } : {}),
    tag: d.tag || `autogrid-${Date.now()}`,
    renotify: true,
    requireInteraction: isCritical,
    vibrate: isCritical ? [200, 100, 200, 100, 200] : [100, 50, 100],
    actions: [
      { action: 'open', title: 'Öppna' },
      { action: 'close', title: 'Stäng' }
    ],
    data: { url: d.url || 'https://amarsut.github.io/lager/OS/#chat' }
  };

  if (d.image && d.image.startsWith('https://')) {
    options.image = d.image;
  }

  return self.registration.showNotification(title, options);
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  if (event.action === 'close') return;

  const targetUrl = event.notification.data?.url || 'https://amarsut.github.io/lager/OS/#chat';

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      for (const client of windowClients) {
        if (client.url.includes('/lager/OS/') && 'focus' in client) {
          client.navigate(targetUrl);
          return client.focus();
        }
      }
      return clients.openWindow(targetUrl);
    })
  );
});
