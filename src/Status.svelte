<script lang="ts">
	import { onMount } from 'svelte';
	import { getLineStatuses, lineColor, type LineStatus } from './lib/tfl';

	let lines = $state<LineStatus[] | null>(null);
	let updatedAt = $state('');
	let loading = $state(false);
	let error = $state('');

	async function refresh() {
		loading = true;
		error = '';
		try {
			lines = await getLineStatuses();
			updatedAt = new Date().toLocaleTimeString('en-GB');
		} catch (e) {
			error = e instanceof Error ? e.message : 'Request failed';
		} finally {
			loading = false;
		}
	}

	onMount(() => {
		void refresh();
	});
</script>

<div class="header">
	<h2>Line status</h2>
	<div class="tools">
		{#if updatedAt}
			<span class="updated">{updatedAt}</span>
		{/if}
		<button type="button" onclick={refresh} disabled={loading}>
			{loading ? '…' : 'refresh'}
		</button>
	</div>
</div>

{#if error}
	<p class="error">{error}</p>
{:else if lines === null}
	<p class="muted">loading…</p>
{:else}
	<ul class="lines">
		{#each lines as line (line.id)}
			<li>
				<div class="row">
					<span class="line-mark" style:background={lineColor(line.id)}></span>
					<span class="name">{line.name}</span>
					<span class="status" class:bad={!line.good}>
						{#if !line.good}⚠{/if}
						{line.statusDescription}
					</span>
				</div>
				{#if !line.good && line.reason}
					<p class="reason">{line.reason}</p>
				{/if}
			</li>
		{/each}
	</ul>
{/if}

<style>
	.header {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 0.5rem;
	}
	h2 {
		margin: 0;
		font-size: 1.15rem;
	}
	.tools {
		display: flex;
		align-items: center;
		gap: 0.5rem;
	}
	.updated {
		color: var(--muted);
		font-size: 0.8rem;
		font-variant-numeric: tabular-nums;
	}
	.tools button {
		background: var(--btn);
		border: 1px solid var(--border);
		color: var(--text);
		border-radius: 6px;
		padding: 0.3rem 0.7rem;
		font-size: 0.85rem;
		cursor: pointer;
		font-family: inherit;
	}
	.tools button:hover {
		border-color: var(--accent);
	}
	.tools button:disabled {
		opacity: 0.5;
		cursor: default;
	}
	.error {
		color: var(--danger);
		font-size: 0.9rem;
	}
	.muted {
		color: var(--muted);
	}
	.lines {
		list-style: none;
		margin: 0.8rem 0 0;
		padding: 0;
		background: var(--card);
		border: 1px solid var(--border);
		border-radius: 10px;
		overflow: hidden;
	}
	.lines li {
		padding: 0.55rem 0.8rem;
		border-bottom: 1px solid var(--border);
	}
	.lines li:last-child {
		border-bottom: none;
	}
	.row {
		display: flex;
		align-items: center;
		gap: 0.5rem;
	}
	.line-mark {
		width: 0.8rem;
		height: 0.8rem;
		border-radius: 3px;
		flex-shrink: 0;
	}
	.name {
		font-size: 0.95rem;
	}
	.status {
		margin-left: auto;
		color: var(--muted);
		font-size: 0.9rem;
		white-space: nowrap;
	}
	.status.bad {
		color: var(--danger);
		font-weight: 600;
	}
	.reason {
		margin: 0.4rem 0 0;
		color: var(--muted);
		font-size: 0.85rem;
		line-height: 1.4;
	}
</style>
