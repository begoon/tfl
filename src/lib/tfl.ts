const API = 'https://api.tfl.gov.uk';
const MODES = 'tube,dlr,overground,elizabeth-line,tram';

export interface Station {
	id: string;
	name: string;
}

export interface SearchMatch extends Station {
	modes: string[];
}

interface StopPoint {
	naptanId?: string;
	id?: string;
	stopType?: string;
	commonName?: string;
	children?: StopPoint[];
}

export interface Prediction {
	lineId: string;
	lineName: string;
	platformName: string;
	destinationName?: string;
	towards?: string;
	timeToStation: number; // seconds
}

export interface BoardGroup {
	lineId: string;
	lineName: string;
	platform: string;
	trains: { destination: string; eta: string }[];
}

export interface LineStatus {
	id: string;
	name: string;
	modeName: string;
	statusDescription: string;
	good: boolean;
	reason?: string;
}

interface RawLineStatus {
	id: string;
	name: string;
	modeName: string;
	lineStatuses: {
		statusSeverity: number;
		statusSeverityDescription: string;
		reason?: string;
	}[];
}

async function get<T>(path: string): Promise<T> {
	const response = await fetch(`${API}${path}`);
	if (!response.ok) throw new Error(`TfL API responded ${response.status}`);
	return response.json() as Promise<T>;
}

export async function searchStations(query: string): Promise<SearchMatch[]> {
	const { matches } = await get<{ matches?: { id: string; name: string; modes: string[] }[] }>(
		`/StopPoint/Search/${encodeURIComponent(query)}?modes=${MODES}&maxResults=8`
	);
	return matches ?? [];
}

// A search match can be a hub (e.g. HUBKGX) whose arrivals live on child
// station stop points, so collect every arrival-capable descendant id.
function collectStationIds(stop: StopPoint, ids: Set<string>): void {
	const id = stop.naptanId ?? stop.id;
	if (
		id &&
		['NaptanMetroStation', 'NaptanRailStation', 'TransportInterchange'].includes(
			stop.stopType ?? ''
		)
	) {
		ids.add(id);
	}
	for (const child of stop.children ?? []) collectStationIds(child, ids);
}

function formatEta(seconds: number): string {
	const minutes = Math.floor(seconds / 60);
	return minutes < 1 ? 'Due' : `${minutes} min`;
}

function shortDestination(prediction: Prediction): string {
	const name = prediction.towards || prediction.destinationName || 'Check front of train';
	return name
		.replace(/ Underground Station$/, '')
		.replace(/ Rail Station$/, '')
		.replace(/ DLR Station$/, '');
}

export async function getBoard(stationId: string): Promise<BoardGroup[]> {
	const stop = await get<StopPoint>(`/StopPoint/${stationId}`);
	const ids = new Set<string>();
	collectStationIds(stop, ids);
	if (ids.size === 0) ids.add(stationId);

	const arrivals = (
		await Promise.all(
			[...ids].map((id) => get<Prediction[]>(`/StopPoint/${id}/Arrivals`).catch(() => []))
		)
	).flat();

	const byPlatform = new Map<string, Prediction[]>();
	for (const prediction of arrivals) {
		const platform = prediction.platformName || 'Platform unknown';
		const key = `${prediction.lineName}|${platform}`;
		byPlatform.set(key, [...(byPlatform.get(key) ?? []), prediction]);
	}

	return [...byPlatform.keys()].sort().map((key) => {
		const trains = byPlatform
			.get(key)!
			.sort((a, b) => a.timeToStation - b.timeToStation)
			.slice(0, 4);
		return {
			lineId: trains[0].lineId,
			lineName: trains[0].lineName,
			platform: key.split('|')[1],
			trains: trains.map((train) => ({
				destination: shortDestination(train),
				eta: formatEta(train.timeToStation)
			}))
		};
	});
}

export async function getLineStatuses(): Promise<LineStatus[]> {
	const lines = await get<RawLineStatus[]>(`/Line/Mode/${MODES}/Status`);
	return lines
		.sort((a, b) => a.name.localeCompare(b.name))
		.map((line) => {
			// A line can carry several simultaneous statuses (e.g. part closure +
			// minor delays); show the most severe one (lower severity = worse).
			const status = [...line.lineStatuses].sort(
				(a, b) => a.statusSeverity - b.statusSeverity
			)[0];
			return {
				id: line.id,
				name: line.name,
				modeName: line.modeName,
				statusDescription: status?.statusSeverityDescription ?? 'Unknown',
				good: status?.statusSeverityDescription === 'Good Service',
				reason: status?.reason
			};
		});
}

const LINE_COLORS: Record<string, string> = {
	bakerloo: '#b36305',
	central: '#e32017',
	circle: '#ffd300',
	district: '#00782a',
	'hammersmith-city': '#f3a9bb',
	jubilee: '#a0a5a9',
	metropolitan: '#9b0056',
	northern: '#404040',
	piccadilly: '#003688',
	victoria: '#0098d4',
	'waterloo-city': '#95cdba',
	dlr: '#00a4a7',
	'elizabeth-line': '#6950a1',
	elizabeth: '#6950a1',
	tram: '#84b817',
	liberty: '#5d6061',
	lioness: '#faa61a',
	mildmay: '#0077ad',
	suffragette: '#5bbd72',
	weaver: '#823a62',
	windrush: '#ed1b00'
};

export function lineColor(lineId: string): string {
	return LINE_COLORS[lineId] ?? '#8a92a5';
}
