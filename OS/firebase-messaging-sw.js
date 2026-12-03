importScripts('https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.12.2/firebase-messaging-compat.js');

firebase.initializeApp({
    apiKey: "AIzaSyDwCQkUl-je3L3kF7EuxRC6Dm6Gw2N0nJw",
    authDomain: "planerare-f6006.firebaseapp.com",
    projectId: "planerare-f6006",
    storageBucket: "planerare-f6006.firebasestorage.app",
    messagingSenderId: "360462069749",
    appId: "1:360462069749:web:c754879f3f75d5ef3cbabc"
});

const messaging = firebase.messaging();

messaging.onBackgroundMessage((payload) => {
  const title = payload.data?.title || 'AutoGrid • Meddelande';
  const body = payload.data?.body || 'Nytt meddelande i chatten';
  const tag = payload.data?.messageId || 'autogrid-chat';

  return self.registration.showNotification(title, {
    body,
    tag,
    renotify: false,
    data: { url: payload.data?.url || 'https://amarsut.github.io/lager/OS/' }
  });
});

self.addEventListener('push', (event) => {
    if (!event.data) return;
    let data = {};
    try {
        data = event.data.json();
    } catch (e) {
        data = { body: event.data.text() };
    }
    const title = data.notification?.title || data.data?.title || data.title || 'AutoGrid Chatt';
    const body = data.notification?.body || data.data?.body || data.body || 'Nytt meddelande';
    event.waitUntil(
        self.registration.showNotification(title, {
            body,
            icon: '/icons/192x192.png',
            silent: false,
            vibrate: [200, 100, 200]
        })
    );
});

self.addEventListener('install', () => {
    self.skipWaiting();
});
