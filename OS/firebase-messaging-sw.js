importScripts('https://www.gstatic.com/firebasejs/9.6.1/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/9.6.1/firebase-messaging-compat.js');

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

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = event.notification.data?.url || 'https://amarsut.github.io/lager/OS/';
  event.waitUntil(clients.openWindow(url));
});
