// Shows the cached page immediately and refreshes it in the background, so a
// new deploy appears on the launch after next contact with the network.
// TfL API calls are never intercepted: departures and statuses are always live.

// Caches are shared by everything on the origin, so only touch our own name.
const CACHE = 'tfl-page';
const PAGE = self.registration.scope;

async function refresh() {
	// no-cache: revalidate with the server instead of trusting the HTTP cache.
	const response = await fetch(PAGE, { cache: 'no-cache' });
	if (response.ok && !response.redirected) {
		const cache = await caches.open(CACHE);
		await cache.put(PAGE, response.clone());
	}
	return response;
}

self.addEventListener('install', (event) => {
	event.waitUntil(
		refresh().then((response) => {
			if (!response.ok) throw new Error(`page responded ${response.status}`);
			return self.skipWaiting();
		})
	);
});

self.addEventListener('activate', (event) => {
	event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event) => {
	const { request } = event;
	if (request.mode !== 'navigate') return;
	// The app is a single page; leave any other path under the scope alone.
	const url = new URL(request.url);
	if (url.origin + url.pathname !== PAGE) return;

	const fresh = refresh();
	event.waitUntil(fresh.catch(() => {}));
	event.respondWith(
		caches
			.open(CACHE)
			.then((cache) => cache.match(PAGE))
			.then((cached) => cached ?? fresh)
	);
});
