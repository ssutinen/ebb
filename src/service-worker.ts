/// <reference types="@sveltejs/kit" />
/// <reference no-default-lib="true"/>
/// <reference lib="esnext" />
/// <reference lib="webworker" />

import { immutable, assets, prerendered } from '$app/manifest';
import { version } from '$app/env';

const sw = self as unknown as ServiceWorkerGlobalScope;
const CACHE_NAME = `ebb-cache-${version}`;
const PRECACHE_ASSETS = Array.from(new Set([...immutable, ...assets, ...prerendered, '/']));
const PRECACHE_SET = new Set(PRECACHE_ASSETS);

sw.addEventListener('install', (event) => {
	event.waitUntil(
		caches
			.open(CACHE_NAME)
			.then((cache) => cache.addAll(PRECACHE_ASSETS))
			.then(() => sw.skipWaiting())
	);
});

sw.addEventListener('activate', (event) => {
	event.waitUntil(
		caches
			.keys()
			.then((keys) =>
				Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))
			)
			.then(() => sw.clients.claim())
	);
});

sw.addEventListener('fetch', (event) => {
	if (event.request.method !== 'GET') return;

	const url = new URL(event.request.url);
	if (url.origin !== sw.location.origin) return;

	event.respondWith(
		(async () => {
			const cache = await caches.open(CACHE_NAME);

			// Serve versioned build assets and static files cache-first for instant offline loads
			if (PRECACHE_SET.has(url.pathname)) {
				const cached = await cache.match(url.pathname);
				if (cached) return cached;
			}

			// Navigation requests: network-first with seamless offline fallback to cached app shell
			if (event.request.mode === 'navigate') {
				try {
					const response = await fetch(event.request);
					if (response.ok) {
						cache.put('/', response.clone());
					}
					return response;
				} catch {
					const cachedShell = (await cache.match('/')) || (await cache.match('/200.html'));
					if (cachedShell) return cachedShell;
				}
			}

			// Default same-origin requests: network-first, fallback to cache
			try {
				const response = await fetch(event.request);
				if (response.ok && response.type === 'basic') {
					cache.put(event.request, response.clone());
				}
				return response;
			} catch {
				const cached = await cache.match(event.request);
				if (cached) return cached;
				return new Response('Offline', { status: 503, statusText: 'Offline' });
			}
		})()
	);
});
