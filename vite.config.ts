import { svelte } from '@sveltejs/vite-plugin-svelte';
import { execSync } from 'node:child_process';
import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

function getCommit() {
	try {
		return execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] })
			.toString()
			.trim();
	} catch {
		return 'dev';
	}
}

export default defineConfig({
	plugins: [svelte(), viteSingleFile()],
	define: {
		__COMMIT__: JSON.stringify(getCommit())
	},
	build: {
		outDir: 'docs',
		emptyOutDir: true
	}
});
