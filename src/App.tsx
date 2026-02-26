import { useEffect, useMemo, useRef, useState } from "react";
import L from "leaflet";
import {
  allLines,
  baseStations,
  lineStops,
  type BaseStation,
  type Station,
} from "./data/berlinUbahn";
import "./App.css";
import "leaflet/dist/leaflet.css";

type ApiStation = {
  id: string;
  name?: string;
  lines?: string[];
  elevator?: string;
  outageNote?: string;
  district?: string;
};

const API_URL = import.meta.env.VITE_ELEVATOR_API_URL as string | undefined;
const REFRESH_MS = Number(import.meta.env.VITE_ELEVATOR_REFRESH_MS ?? 30000);
const DB_API_BASE =
  (import.meta.env.VITE_DB_TRANSPORT_REST_BASE as string | undefined) ??
  "https://v6.db.transport.rest";

type DbLocation = {
  id?: string;
  location?: {
    latitude?: number;
    longitude?: number;
  };
};

type ResolvedStationMeta = {
  stopIdsByStationId: Map<string, string>;
  coordsByStationId: Map<string, [number, number]>;
};

type DbRemark = {
  summary?: string;
  text?: string;
};

type DbDeparture = {
  remarks?: DbRemark[];
};

type DbDeparturesResponse = {
  departures?: DbDeparture[];
};

const statusLabel: Record<Station["elevator"], string> = {
  working: "Working",
  outage: "Outage",
  none: "No elevator",
  unknown: "Unknown",
};

const baseStationById = new Map(
  baseStations.map((station) => [station.id, station]),
);

const unknownStations: Station[] = baseStations.map((station) =>
  toStationWithStatus(station, "unknown"),
);

function toStationWithStatus(
  station: BaseStation,
  elevator: Station["elevator"],
  outageNote?: string,
): Station {
  return {
    ...station,
    elevator,
    outageNote,
  };
}

function buildGraph() {
  const graph = new Map<string, Set<string>>();

  for (const stopIds of Object.values(lineStops)) {
    for (let i = 0; i < stopIds.length - 1; i += 1) {
      const from = stopIds[i];
      const to = stopIds[i + 1];

      if (!graph.has(from)) graph.set(from, new Set());
      if (!graph.has(to)) graph.set(to, new Set());
      graph.get(from)?.add(to);
      graph.get(to)?.add(from);
    }
  }

  return graph;
}

function normalizeElevatorStatus(
  status: string | undefined,
): Station["elevator"] | null {
  if (!status) return null;

  const normalized = status.toLowerCase();
  if (["working", "in_service", "available", "up"].includes(normalized)) {
    return "working";
  }

  if (
    ["outage", "out_of_service", "down", "unavailable"].includes(normalized)
  ) {
    return "outage";
  }

  if (["none", "no_elevator", "not_available"].includes(normalized)) {
    return "none";
  }

  return null;
}

function mergeStationsFromApi(payload: unknown): Station[] | null {
  const rawList = Array.isArray(payload)
    ? payload
    : typeof payload === "object" && payload !== null && "stations" in payload
      ? (payload as { stations?: unknown }).stations
      : null;

  if (!Array.isArray(rawList)) return null;

  const stationMap = new Map<string, Station>(
    baseStations.map((station) => [
      station.id,
      toStationWithStatus(station, "unknown"),
    ]),
  );

  for (const entry of rawList) {
    if (!entry || typeof entry !== "object") continue;

    const candidate = entry as ApiStation;
    if (!candidate.id) continue;

    const fallback = baseStationById.get(candidate.id);
    if (!fallback) continue;

    const elevator = normalizeElevatorStatus(candidate.elevator) ?? "unknown";
    if (!elevator) continue;

    const name = candidate.name ?? fallback.name;
    const lines = candidate.lines ?? fallback.lines;
    const district = candidate.district ?? fallback.district;
    if (!name || !lines || !district) continue;

    stationMap.set(candidate.id, {
      id: candidate.id,
      name,
      lines,
      district,
      elevator,
      outageNote: candidate.outageNote,
    });
  }

  return baseStations
    .map((station) => stationMap.get(station.id) ?? station)
    .filter((station): station is Station => Boolean(station));
}

function hasElevatorOutageSignal(input: string) {
  const text = input.toLowerCase();
  const elevatorKeywords = ["aufzug", "elevator", "lift"];
  const disruptionKeywords = [
    "defekt",
    "ausser betrieb",
    "außer betrieb",
    "gestört",
    "nicht verfügbar",
    "out of service",
    "not available",
    "störung",
    "disruption",
    "fault",
  ];

  return (
    elevatorKeywords.some((keyword) => text.includes(keyword)) &&
    disruptionKeywords.some((keyword) => text.includes(keyword))
  );
}

async function resolveStopIds(baseUrl: string) {
  const stopIdsByStationId = new Map<string, string>();
  const coordsByStationId = new Map<string, [number, number]>();

  await Promise.all(
    baseStations.map(async (station) => {
      const query = encodeURIComponent(`${station.name} Berlin`);
      const url = `${baseUrl}/locations?query=${query}&results=1&stops=true&addresses=false&poi=false`;
      const response = await fetch(url, {
        headers: { Accept: "application/json" },
        cache: "no-store",
      });

      if (!response.ok) return;

      const locations = (await response.json()) as DbLocation[];
      const firstLocation = locations[0];
      const stopId = firstLocation?.id;
      if (stopId) stopIdsByStationId.set(station.id, stopId);

      const latitude = firstLocation?.location?.latitude;
      const longitude = firstLocation?.location?.longitude;

      if (typeof latitude === "number" && typeof longitude === "number") {
        coordsByStationId.set(station.id, [latitude, longitude]);
      }
    }),
  );

  return {
    stopIdsByStationId,
    coordsByStationId,
  } satisfies ResolvedStationMeta;
}

async function fetchStationsFromDbTransportRest(
  baseUrl: string,
  stopIdsByStationId: Map<string, string>,
): Promise<Station[]> {
  const nextStations = await Promise.all(
    baseStations.map(async (station) => {
      const stopId = stopIdsByStationId.get(station.id);
      if (!stopId) return toStationWithStatus(station, "unknown");

      const url = `${baseUrl}/stops/${encodeURIComponent(stopId)}/departures?duration=45&remarks=true&language=de`;
      const response = await fetch(url, {
        headers: { Accept: "application/json" },
        cache: "no-store",
      });

      if (!response.ok) return toStationWithStatus(station, "unknown");

      const payload = (await response.json()) as DbDeparturesResponse;
      const departures = payload.departures ?? [];

      if (departures.length === 0) {
        return toStationWithStatus(station, "unknown");
      }

      const outageRemark = departures
        .flatMap((departure) => departure.remarks ?? [])
        .find((remark) => {
          const text = `${remark.summary ?? ""} ${remark.text ?? ""}`;
          return hasElevatorOutageSignal(text);
        });

      if (!outageRemark) {
        return toStationWithStatus(station, "working");
      }

      return toStationWithStatus(
        station,
        "outage",
        outageRemark.summary ?? outageRemark.text ?? "Live disruption",
      );
    }),
  );

  return nextStations;
}

function findAccessiblePath(
  fromId: string,
  toId: string,
  stationById: Map<string, Station>,
) {
  if (fromId === toId) return [fromId];

  const graph = buildGraph();
  const queue: string[] = [fromId];
  const visited = new Set<string>([fromId]);
  const prev = new Map<string, string | null>([[fromId, null]]);

  while (queue.length > 0) {
    const current = queue.shift();
    if (!current) continue;

    const neighbors = graph.get(current);
    if (!neighbors) continue;

    for (const next of neighbors) {
      if (visited.has(next)) continue;

      const nextStation = stationById.get(next);
      if (!nextStation) continue;

      const isEndpoint = next === toId;
      const isAccessible = nextStation.elevator === "working";

      if (!isEndpoint && !isAccessible) continue;

      visited.add(next);
      prev.set(next, current);

      if (next === toId) {
        const path: string[] = [];
        let cursor: string | null = toId;
        while (cursor) {
          path.push(cursor);
          cursor = prev.get(cursor) ?? null;
        }
        return path.reverse();
      }

      queue.push(next);
    }
  }

  return null;
}

function App() {
  const resolvedStationMetaRef = useRef<ResolvedStationMeta | null>(null);
  const mapElementRef = useRef<HTMLDivElement | null>(null);
  const leafletMapRef = useRef<L.Map | null>(null);
  const markerLayerRef = useRef<L.LayerGroup | null>(null);
  const [stations, setStations] = useState<Station[]>(unknownStations);
  const [stationCoords, setStationCoords] = useState<
    Map<string, [number, number]>
  >(new Map());
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [lastAttempt, setLastAttempt] = useState<Date | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [query, setQuery] = useState("");
  const [selectedLine, setSelectedLine] = useState<string>("All");
  const [showOutagesOnly, setShowOutagesOnly] = useState(false);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  useEffect(() => {
    let mounted = true;

    const fetchStations = async () => {
      try {
        if (API_URL) {
          if (!resolvedStationMetaRef.current) {
            resolvedStationMetaRef.current = await resolveStopIds(DB_API_BASE);
            if (!mounted) return;
            setStationCoords(resolvedStationMetaRef.current.coordsByStationId);
          }

          const response = await fetch(API_URL, {
            headers: { Accept: "application/json" },
            cache: "no-store",
          });

          if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
          }

          const payload = await response.json();
          const merged = mergeStationsFromApi(payload);
          if (!merged || merged.length === 0) {
            throw new Error("Invalid API payload format");
          }

          if (!mounted) return;

          setStations(merged);
          setLoadError(null);
          setLastUpdated(new Date());
          return;
        }

        if (!resolvedStationMetaRef.current) {
          resolvedStationMetaRef.current = await resolveStopIds(DB_API_BASE);
          if (!mounted) return;
          setStationCoords(resolvedStationMetaRef.current.coordsByStationId);
        }

        const liveStations = await fetchStationsFromDbTransportRest(
          DB_API_BASE,
          resolvedStationMetaRef.current.stopIdsByStationId,
        );

        if (!mounted) return;

        setStations(liveStations);
        setLoadError(null);
        setLastUpdated(new Date());
      } catch (error) {
        if (!mounted) return;

        setLoadError(
          `Live API unavailable (${error instanceof Error ? error.message : "Unknown error"}).`,
        );
        setStations(unknownStations);
      } finally {
        if (mounted) {
          setLastAttempt(new Date());
          setIsLoading(false);
        }
      }
    };

    fetchStations();
    const interval = window.setInterval(
      fetchStations,
      Math.max(5000, REFRESH_MS),
    );

    return () => {
      mounted = false;
      window.clearInterval(interval);
    };
  }, []);

  const stationById = useMemo(
    () => new Map(stations.map((station) => [station.id, station])),
    [stations],
  );

  useEffect(() => {
    if (!stationById.has(from)) {
      const first = stations[0]?.id;
      if (first) setFrom(first);
    }

    if (!stationById.has(to)) {
      const fallbackTo = stations[1]?.id ?? stations[0]?.id;
      if (fallbackTo) setTo(fallbackTo);
    }
  }, [from, to, stationById, stations]);

  const visibleStations = useMemo(() => {
    const normalized = query.trim().toLowerCase();

    return stations.filter((station) => {
      const matchesQuery =
        normalized.length === 0 ||
        station.name.toLowerCase().includes(normalized) ||
        station.district.toLowerCase().includes(normalized);

      const matchesLine =
        selectedLine === "All" || station.lines.includes(selectedLine);
      const matchesStatus = !showOutagesOnly || station.elevator === "outage";

      return matchesQuery && matchesLine && matchesStatus;
    });
  }, [query, selectedLine, showOutagesOnly, stations]);

  const pathWithCurrentStations = useMemo(
    () => findAccessiblePath(from, to, stationById),
    [from, to, stationById],
  );

  const outageStationsWithCoords = useMemo(
    () =>
      stations
        .filter((station) => station.elevator === "outage")
        .map((station) => ({
          station,
          coords: stationCoords.get(station.id),
        }))
        .filter(
          (
            stationEntry,
          ): stationEntry is { station: Station; coords: [number, number] } =>
            Boolean(stationEntry.coords),
        ),
    [stations, stationCoords],
  );

  useEffect(() => {
    if (!mapElementRef.current || leafletMapRef.current) return;

    const map = L.map(mapElementRef.current).setView([52.52, 13.405], 11);

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(map);

    markerLayerRef.current = L.layerGroup().addTo(map);
    leafletMapRef.current = map;

    return () => {
      markerLayerRef.current?.clearLayers();
      leafletMapRef.current?.remove();
      markerLayerRef.current = null;
      leafletMapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const markerLayer = markerLayerRef.current;
    if (!markerLayer) return;

    markerLayer.clearLayers();

    outageStationsWithCoords.forEach(({ station, coords }) => {
      const marker = L.circleMarker(coords, {
        radius: 8,
        color: "#991b1b",
        fillColor: "#ef4444",
        fillOpacity: 0.85,
      });

      const popupLines = [
        `<strong>${station.name}</strong>`,
        station.lines.join(" · "),
        station.outageNote,
      ]
        .filter(Boolean)
        .join("<br />");

      marker.bindPopup(popupLines);
      marker.addTo(markerLayer);
    });
  }, [outageStationsWithCoords]);

  const liveStatusText = isLoading
    ? "Refreshing live feed…"
    : loadError
      ? loadError
      : API_URL
        ? `Custom live API active${lastUpdated ? ` · Updated ${lastUpdated.toLocaleTimeString()}` : ""}`
        : `Live data active via db.transport.rest${lastUpdated ? ` · Updated ${lastUpdated.toLocaleTimeString()}` : ""}`;

  return (
    <main className="app">
      <header className="hero">
        <p className="tag">Berlin U-Bahn accessibility</p>
        <h1>Berlin Elevator Map</h1>
        <p className="subtitle">
          Track live elevator availability and quickly find an accessible path.
        </p>
        <p className="subtitle">{liveStatusText}</p>
      </header>

      <section className="panel controls">
        <label>
          Search station or district
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="e.g. Alexanderplatz, Neukölln"
          />
        </label>

        <div className="line-filter">
          <button
            className={selectedLine === "All" ? "chip active" : "chip"}
            onClick={() => setSelectedLine("All")}
          >
            All
          </button>
          {allLines.map((line) => (
            <button
              key={line}
              className={selectedLine === line ? "chip active" : "chip"}
              onClick={() => setSelectedLine(line)}
            >
              {line}
            </button>
          ))}
        </div>

        <label className="checkbox">
          <input
            type="checkbox"
            checked={showOutagesOnly}
            onChange={(event) => setShowOutagesOnly(event.target.checked)}
          />
          Show outages only
        </label>
      </section>

      <section className="panel">
        <div className="panel-header">
          <h2>Outage map</h2>
          <span>{outageStationsWithCoords.length} outages mapped</span>
        </div>

        {outageStationsWithCoords.length > 0 ? (
          <div ref={mapElementRef} className="outage-map" />
        ) : (
          <p className="map-empty">
            No outage markers available yet from the live feed.
          </p>
        )}
      </section>

      <section className="panel">
        <div className="panel-header">
          <h2>Station status</h2>
          <span>{visibleStations.length} results</span>
        </div>

        {loadError ? (
          <p className="no-path">
            Live data currently unavailable. Showing unknown status until the
            feed recovers.
            {lastAttempt
              ? ` Last attempt: ${lastAttempt.toLocaleTimeString()}.`
              : ""}
          </p>
        ) : null}

        <ul className="station-list">
          {visibleStations.map((station) => (
            <li key={station.id} className="station-card">
              <div>
                <h3>{station.name}</h3>
                <p>
                  {station.district} · {station.lines.join(" · ")}
                </p>
              </div>
              <div className="status-block">
                <span className={`status ${station.elevator}`}>
                  {statusLabel[station.elevator]}
                </span>
                {station.outageNote ? (
                  <small>{station.outageNote}</small>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="panel route-planner">
        <div className="panel-header">
          <h2>Accessible trip planner</h2>
        </div>

        <div className="route-controls">
          <label>
            From
            <select
              value={from}
              onChange={(event) => setFrom(event.target.value)}
            >
              {stations.map((station) => (
                <option key={station.id} value={station.id}>
                  {station.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            To
            <select value={to} onChange={(event) => setTo(event.target.value)}>
              {stations.map((station) => (
                <option key={station.id} value={station.id}>
                  {station.name}
                </option>
              ))}
            </select>
          </label>
        </div>

        {pathWithCurrentStations ? (
          <ol className="path">
            {pathWithCurrentStations.map((stationId) => (
              <li key={stationId}>
                {stationById.get(stationId)?.name ?? stationId}
              </li>
            ))}
          </ol>
        ) : (
          <p className="no-path">
            No fully accessible route found right now with current outages.
          </p>
        )}
      </section>
    </main>
  );
}

export default App;
