<script lang="ts">
	import {
		getBoard,
		lineColor,
		searchStations,
		type BoardGroup,
		type SearchMatch,
		type Station
	} from './lib/tfl';
	import { stars, MAX_STARS } from './lib/stars.svelte';

	let queryText = $state('');
	let suggestions = $state<SearchMatch[]>([]);
	let suggestionsOpen = $state(false);
	let selected = $state<Station | null>(null);

	let board = $state<BoardGroup[] | null>(null);
	let boardStation = $state<Station | null>(null);
	let updatedAt = $state('');
	let loading = $state(false);
	let error = $state('');

	let searchTimer: ReturnType<typeof setTimeout> | undefined;

	function onInput() {
		selected = null;
		clearTimeout(searchTimer);
		const text = queryText.trim();
		if (text.length < 2) {
			suggestions = [];
			suggestionsOpen = false;
			return;
		}
		searchTimer = setTimeout(async () => {
			try {
				suggestions = await searchStations(text);
				suggestionsOpen = suggestions.length > 0;
			} catch {
				suggestions = [];
				suggestionsOpen = false;
			}
		}, 300);
	}

	function pick(match: SearchMatch) {
		selected = { id: match.id, name: match.name };
		queryText = match.name;
		suggestionsOpen = false;
	}

	async function query(station?: Station) {
		clearTimeout(searchTimer);
		suggestionsOpen = false;
		error = '';

		let target = station ?? selected;
		loading = true;
		try {
			if (!target) {
				const text = queryText.trim();
				if (!text) return;
				const matches = await searchStations(text);
				if (!matches.length) {
					error = `No station found matching "${text}"`;
					return;
				}
				target = { id: matches[0].id, name: matches[0].name };
			}
			selected = target;
			queryText = target.name;
			board = await getBoard(target.id);
			boardStation = target;
			updatedAt = new Date().toLocaleTimeString('en-GB');
		} catch (e) {
			error = e instanceof Error ? e.message : 'Request failed';
		} finally {
			loading = false;
		}
	}

	function toggleStar() {
		if (!boardStation) return;
		if (!stars.toggle(boardStation)) {
			error = `Up to ${MAX_STARS} starred stations — unstar one first`;
		}
	}
</script>

{#if stars.list.length > 0}
	<div class="starred">
		{#each stars.list as station (station.id)}
			<button type="button" class="chip" onclick={() => query(station)}>
				★ {station.name}
			</button>
		{/each}
	</div>
{/if}

<form
	class="selector"
	onsubmit={(event) => {
		event.preventDefault();
		query();
	}}
>
	<div class="search">
		<input
			type="text"
			placeholder="station name…"
			bind:value={queryText}
			oninput={onInput}
			onfocus={() => (suggestionsOpen = suggestions.length > 0)}
			autocomplete="off"
			autocorrect="off"
			spellcheck="false"
		/>
		{#if suggestionsOpen}
			<ul class="suggestions">
				{#each suggestions as match (match.id)}
					<li>
						<button type="button" onclick={() => pick(match)}>
							{match.name}
							<span class="modes">{match.modes.join(', ')}</span>
						</button>
					</li>
				{/each}
			</ul>
		{/if}
	</div>
	<button type="submit" class="query" disabled={loading || !queryText.trim()}>
		{loading ? '…' : 'query'}
	</button>
</form>

{#if error}
	<p class="error">{error}</p>
{/if}

{#if board && boardStation}
	<div class="board-header">
		<h2>{boardStation.name}</h2>
		<div class="board-tools">
			<span class="updated">{updatedAt}</span>
			<button
				type="button"
				class="star"
				class:on={stars.has(boardStation.id)}
				onclick={toggleStar}
				title={stars.has(boardStation.id) ? 'Unstar station' : 'Star station'}
			>
				{stars.has(boardStation.id) ? '★' : '☆'}
			</button>
		</div>
	</div>

	{#if board.length === 0}
		<p class="empty">No arrivals reported (station may be closed or data unavailable).</p>
	{:else}
		{#each board as group (group.lineName + group.platform)}
			<section class="platform">
				<header>
					<span class="line-mark" style:background={lineColor(group.lineId)}></span>
					<span class="line-name">{group.lineName}</span>
					<span class="platform-name">{group.platform}</span>
				</header>
				<ol>
					{#each group.trains as train, index (index)}
						<li>
							<span class="destination">{train.destination}</span>
							<span class="eta" class:due={train.eta === 'Due'}>{train.eta}</span>
						</li>
					{/each}
				</ol>
			</section>
		{/each}
	{/if}
{/if}

<style>
	.starred {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		margin-bottom: 0.8rem;
	}
	.chip {
		background: var(--card);
		border: 1px solid var(--border);
		color: var(--text);
		border-radius: 999px;
		padding: 0.35rem 0.8rem;
		font-size: 0.9rem;
		cursor: pointer;
		font-family: inherit;
	}
	.chip:hover {
		border-color: var(--accent);
	}
	.selector {
		display: flex;
		gap: 0.5rem;
	}
	.search {
		position: relative;
		flex: 1;
	}
	input {
		width: 100%;
		box-sizing: border-box;
		background: var(--card);
		border: 1px solid var(--border);
		color: var(--text);
		border-radius: 8px;
		padding: 0.55rem 0.7rem;
		font-size: 1rem;
		font-family: inherit;
	}
	input:focus {
		outline: none;
		border-color: var(--accent);
	}
	.suggestions {
		position: absolute;
		top: calc(100% + 4px);
		left: 0;
		right: 0;
		margin: 0;
		padding: 0.25rem;
		list-style: none;
		background: var(--card);
		border: 1px solid var(--border);
		border-radius: 8px;
		box-shadow: 0 8px 24px rgba(0, 0, 0, 0.15);
		z-index: 10;
		max-height: 40dvh;
		overflow-y: auto;
	}
	.suggestions button {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
		gap: 0.5rem;
		width: 100%;
		text-align: left;
		background: transparent;
		border: none;
		color: var(--text);
		padding: 0.5rem 0.6rem;
		border-radius: 6px;
		font-size: 0.95rem;
		cursor: pointer;
		font-family: inherit;
	}
	.suggestions button:hover {
		background: var(--card-alt);
	}
	.modes {
		color: var(--muted);
		font-size: 0.75rem;
		white-space: nowrap;
	}
	.query {
		background: var(--accent);
		border: 1px solid var(--accent);
		color: var(--bg);
		border-radius: 8px;
		padding: 0.55rem 1.1rem;
		font-size: 1rem;
		cursor: pointer;
		font-family: inherit;
	}
	.query:disabled {
		opacity: 0.5;
		cursor: default;
	}
	.error {
		color: var(--danger);
		font-size: 0.9rem;
	}
	.board-header {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 0.5rem;
		margin-top: 1.4rem;
	}
	.board-header h2 {
		margin: 0;
		font-size: 1.15rem;
	}
	.board-tools {
		display: flex;
		align-items: center;
		gap: 0.5rem;
	}
	.updated {
		color: var(--muted);
		font-size: 0.8rem;
		font-variant-numeric: tabular-nums;
	}
	.star {
		background: transparent;
		border: 1px solid var(--border);
		color: var(--muted);
		border-radius: 6px;
		width: 2rem;
		height: 2rem;
		font-size: 1.1rem;
		cursor: pointer;
		font-family: inherit;
	}
	.star.on {
		color: #f5b301;
		border-color: #f5b301;
	}
	.empty {
		color: var(--muted);
	}
	.platform {
		background: var(--card);
		border: 1px solid var(--border);
		border-radius: 10px;
		margin-top: 0.8rem;
		overflow: hidden;
	}
	.platform header {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		padding: 0.55rem 0.8rem;
		background: var(--card-alt);
		border-bottom: 1px solid var(--border);
	}
	.line-mark {
		width: 0.8rem;
		height: 0.8rem;
		border-radius: 3px;
		flex-shrink: 0;
	}
	.line-name {
		font-weight: 600;
		font-size: 0.95rem;
	}
	.platform-name {
		color: var(--muted);
		font-size: 0.85rem;
		margin-left: auto;
	}
	.platform ol {
		list-style: none;
		margin: 0;
		padding: 0.3rem 0.8rem 0.5rem;
	}
	.platform li {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
		gap: 0.5rem;
		padding: 0.3rem 0;
		font-size: 0.95rem;
	}
	.destination {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.eta {
		font-variant-numeric: tabular-nums;
		color: var(--muted);
		white-space: nowrap;
	}
	.eta.due {
		color: var(--accent);
		font-weight: 600;
	}
</style>
