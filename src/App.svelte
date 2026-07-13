<script lang="ts">
	import { onMount } from 'svelte';
	import Status from './Status.svelte';
	import Timetable from './Timetable.svelte';

	let tab = $state<'timetable' | 'status'>('timetable');
	let theme = $state<'light' | 'dark'>('light');

	function syncTab() {
		tab = location.hash === '#status' ? 'status' : 'timetable';
	}

	onMount(() => {
		syncTab();
		const current = document.documentElement.getAttribute('data-theme');
		theme = current === 'dark' ? 'dark' : 'light';
	});

	function toggleTheme() {
		const next: 'light' | 'dark' = theme === 'dark' ? 'light' : 'dark';
		theme = next;
		document.documentElement.setAttribute('data-theme', next);
		try {
			localStorage.setItem('tfl-theme', next);
		} catch (e) {
			// ignore
		}
	}
</script>

<svelte:window onhashchange={syncTab} />

<div class="shell">
	<nav>
		<div class="links">
			<a href="#timetable" class:active={tab === 'timetable'}>time table</a>
			<a href="#status" class:active={tab === 'status'}>status</a>
		</div>
		<div class="right">
			<span class="commit" title="build {__COMMIT__}">{__COMMIT__}</span>
			<button
				type="button"
				class="theme"
				onclick={toggleTheme}
				title="Switch theme"
				aria-label="Switch to {theme === 'dark' ? 'light' : 'dark'} mode"
			>
				{#if theme === 'dark'}
					<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
						<circle cx="12" cy="12" r="4" fill="currentColor" />
						<g stroke="currentColor" stroke-width="2" stroke-linecap="round">
							<line x1="12" y1="2" x2="12" y2="5" />
							<line x1="12" y1="19" x2="12" y2="22" />
							<line x1="2" y1="12" x2="5" y2="12" />
							<line x1="19" y1="12" x2="22" y2="12" />
							<line x1="4.5" y1="4.5" x2="6.6" y2="6.6" />
							<line x1="17.4" y1="17.4" x2="19.5" y2="19.5" />
							<line x1="4.5" y1="19.5" x2="6.6" y2="17.4" />
							<line x1="17.4" y1="6.6" x2="19.5" y2="4.5" />
						</g>
					</svg>
				{:else}
					<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
						<path d="M21 13.5A9 9 0 1 1 10.5 3a7 7 0 0 0 10.5 10.5z" fill="currentColor" />
					</svg>
				{/if}
			</button>
		</div>
	</nav>
	<!-- Both tabs stay mounted so a queried board survives switching away and back. -->
	<main>
		<div class:hidden={tab !== 'timetable'}>
			<Timetable />
		</div>
		<div class:hidden={tab !== 'status'}>
			<Status />
		</div>
	</main>
</div>

<style>
	:global(:root[data-theme='dark']) {
		--bg: #0f1115;
		--card: #171a21;
		--card-alt: #1c2029;
		--border: #242834;
		--btn: #1f2430;
		--btn-active: #2a3040;
		--text: #e9ecf2;
		--muted: #8a92a5;
		--accent: #6ea8ff;
		--danger: #f08080;
		color-scheme: dark;
	}
	:global(:root[data-theme='light']) {
		--bg: #f6f7fa;
		--card: #ffffff;
		--card-alt: #eef0f6;
		--border: #d9dde5;
		--btn: #eef0f6;
		--btn-active: #dee2ec;
		--text: #1a1d24;
		--muted: #6a7286;
		--accent: #2a63c4;
		--danger: #c44040;
		color-scheme: light;
	}
	:global(body) {
		margin: 0;
		background: var(--bg);
		color: var(--text);
		font-family:
			ui-sans-serif,
			system-ui,
			-apple-system,
			'Segoe UI',
			Roboto,
			sans-serif;
	}
	.shell {
		min-height: 100dvh;
		display: flex;
		flex-direction: column;
		padding-top: env(safe-area-inset-top);
		padding-bottom: env(safe-area-inset-bottom);
	}
	nav {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 0.5rem;
		padding: 0.9rem max(0.6rem, env(safe-area-inset-left)) 0.9rem
			max(0.6rem, env(safe-area-inset-right));
		border-bottom: 1px solid var(--border);
		position: sticky;
		top: env(safe-area-inset-top);
		background: var(--bg);
		z-index: 1;
	}
	.links {
		display: flex;
		align-items: baseline;
		gap: 0.25rem;
	}
	.right {
		display: flex;
		gap: 0.4rem;
		align-items: center;
	}
	nav a {
		color: var(--muted);
		text-decoration: none;
		font-size: 0.9rem;
		padding: 0.2rem 0.35rem;
		border-radius: 6px;
	}
	nav a.active {
		color: var(--text);
		background: var(--card);
	}
	.commit {
		font-size: 0.7rem;
		color: var(--muted);
		font-variant-numeric: tabular-nums;
		font-family: ui-monospace, SFMono-Regular, monospace;
		opacity: 0.7;
	}
	@media (max-width: 380px) {
		.commit {
			display: none;
		}
	}
	.theme {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		color: var(--muted);
		background: transparent;
		border: 1px solid var(--border);
		padding: 0.2rem;
		width: 1.7rem;
		height: 1.7rem;
		border-radius: 6px;
		cursor: pointer;
		font-family: inherit;
	}
	.theme:hover {
		color: var(--text);
		border-color: var(--accent);
	}
	main {
		padding: 1rem max(1rem, env(safe-area-inset-right)) 1rem max(1rem, env(safe-area-inset-left));
		flex: 1;
		width: 100%;
		max-width: 640px;
		margin: 0 auto;
		box-sizing: border-box;
	}
	@media (min-width: 720px) {
		main {
			padding: 1.5rem 2rem;
		}
	}
	.hidden {
		display: none;
	}
</style>
