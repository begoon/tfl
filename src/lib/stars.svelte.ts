import type { Station } from './tfl';

const KEY = 'tfl-starred-stations';
export const MAX_STARS = 3;

function load(): Station[] {
	try {
		const raw = localStorage.getItem(KEY);
		if (!raw) return [];
		const parsed = JSON.parse(raw);
		if (!Array.isArray(parsed)) return [];
		return parsed
			.filter((s) => s && typeof s.id === 'string' && typeof s.name === 'string')
			.slice(0, MAX_STARS);
	} catch {
		return [];
	}
}

let stations = $state<Station[]>(load());

function persist() {
	try {
		localStorage.setItem(KEY, JSON.stringify(stations));
	} catch {
		// ignore
	}
}

export const stars = {
	get list() {
		return stations;
	},
	has(id: string) {
		return stations.some((s) => s.id === id);
	},
	// Returns false when the list is full and the station is not already starred.
	toggle(station: Station): boolean {
		if (this.has(station.id)) {
			stations = stations.filter((s) => s.id !== station.id);
		} else {
			if (stations.length >= MAX_STARS) return false;
			stations = [...stations, station];
		}
		persist();
		return true;
	}
};
