#!/usr/bin/env bun
// Live departures board for a TfL station, like the countdown displays on the platform.
// Usage: bun tfl.ts <station name>   e.g. bun tfl.ts king's cross

const API = "https://api.tfl.gov.uk";
const MODES = "tube,dlr,overground,elizabeth-line,tram";

interface SearchMatch {
  id: string;
  name: string;
  modes: string[];
}

interface StopPoint {
  naptanId?: string;
  id?: string;
  stopType?: string;
  modes?: string[];
  commonName?: string;
  children?: StopPoint[];
}

interface LineStatus {
  id: string;
  name: string;
  modeName: string;
  lineStatuses: {
    statusSeverity: number;
    statusSeverityDescription: string;
    reason?: string;
  }[];
}

interface Prediction {
  lineName: string;
  platformName: string;
  destinationName?: string;
  towards?: string;
  timeToStation: number; // seconds
  currentLocation?: string;
  modeName?: string;
}

async function get<T>(path: string): Promise<T> {
  const response = await fetch(`${API}${path}`);
  if (!response.ok) {
    throw new Error(`TfL API ${response.status} for ${path}`);
  }
  return response.json() as Promise<T>;
}

async function findStation(query: string): Promise<SearchMatch> {
  const { matches } = await get<{ matches: SearchMatch[] }>(
    `/StopPoint/Search/${encodeURIComponent(query)}?modes=${MODES}`
  );
  if (!matches?.length) {
    console.error(`No station found matching "${query}"`);
    process.exit(1);
  }
  const match = matches[0];
  if (matches.length > 1) {
    console.error(
      `Multiple matches, using "${match.name}". Others: ${matches
        .slice(1, 4)
        .map((m) => m.name)
        .join(", ")}`
    );
  }
  return match;
}

// A search match can be a hub (e.g. HUBKGX) whose arrivals live on child
// station stop points, so collect every arrival-capable descendant id.
function collectStationIds(stop: StopPoint, ids: Set<string>): void {
  const id = stop.naptanId ?? stop.id;
  if (
    id &&
    ["NaptanMetroStation", "NaptanRailStation", "TransportInterchange"].includes(
      stop.stopType ?? ""
    )
  ) {
    ids.add(id);
  }
  for (const child of stop.children ?? []) {
    collectStationIds(child, ids);
  }
}

function formatEta(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  return minutes < 1 ? "Due" : `${minutes} min`;
}

function shortDestination(prediction: Prediction): string {
  const name = prediction.towards || prediction.destinationName || "Check front of train";
  return name
    .replace(/ Underground Station$/, "")
    .replace(/ Rail Station$/, "")
    .replace(/ DLR Station$/, "");
}

async function printLineStatuses(): Promise<void> {
  const lines = await get<LineStatus[]>(`/Line/Mode/${MODES}/Status`);
  console.log(`\n  Line status — ${new Date().toLocaleTimeString("en-GB")}\n`);
  const width = Math.max(...lines.map((line) => line.name.length)) + 2;
  for (const line of lines.sort((a, b) => a.name.localeCompare(b.name))) {
    // A line can carry several simultaneous statuses (e.g. part closure +
    // minor delays); show the most severe one (lower severity = worse).
    const status = [...line.lineStatuses].sort(
      (a, b) => a.statusSeverity - b.statusSeverity
    )[0];
    const good = status.statusSeverityDescription === "Good Service";
    console.log(
      `  ${line.name.padEnd(width)}${good ? "" : "⚠ "}${status.statusSeverityDescription}`
    );
    if (status.reason && !good) {
      console.log(`  ${" ".repeat(width)}${status.reason}`);
    }
  }
  console.log();
}

const args = process.argv.slice(2);
if (args.includes("--status")) {
  await printLineStatuses();
  process.exit(0);
}

const query = args.join(" ").trim();
if (!query) {
  console.error("Usage: tfl <station name> | tfl --status");
  process.exit(1);
}

const match = await findStation(query);
const stop = await get<StopPoint>(`/StopPoint/${match.id}`);
const stationIds = new Set<string>();
collectStationIds(stop, stationIds);
if (stationIds.size === 0) stationIds.add(match.id);

const arrivals = (
  await Promise.all(
    [...stationIds].map((id) =>
      get<Prediction[]>(`/StopPoint/${id}/Arrivals`).catch(() => [])
    )
  )
).flat();

console.log(`\n  ${match.name}`);
console.log(`  ${new Date().toLocaleTimeString("en-GB")}\n`);

if (arrivals.length === 0) {
  console.log("  No arrivals reported (station may be closed or data unavailable).");
  process.exit(0);
}

const byPlatform = new Map<string, Prediction[]>();
for (const prediction of arrivals) {
  const platform = prediction.platformName || "Platform unknown";
  const key = `${prediction.lineName} — ${platform}`;
  byPlatform.set(key, [...(byPlatform.get(key) ?? []), prediction]);
}

for (const key of [...byPlatform.keys()].sort()) {
  console.log(`  ${key}`);
  const trains = byPlatform
    .get(key)!
    .sort((a, b) => a.timeToStation - b.timeToStation)
    .slice(0, 4);
  trains.forEach((train, index) => {
    const eta = formatEta(train.timeToStation).padStart(7);
    console.log(`    ${index + 1}. ${shortDestination(train).padEnd(32)}${eta}`);
  });
  console.log();
}
