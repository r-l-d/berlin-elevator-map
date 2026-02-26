# Berlin Elevator Map

A React + TypeScript app for tracking elevator accessibility across Berlin U-Bahn stations.

## Features

- Live-style station status cards (`Working`, `Outage`, `No elevator`)
- Search by station or district
- Filter by line 
- Outage-only toggle for quick scanning
- Accessible trip planner (finds routes that avoid non-working/non-existent elevators)

## Run locally

1. Install dependencies:

   npm install

2. Start development server:

   npm run dev

3. Build production bundle:

   npm run build

## Notes

- By default, the app uses real live data from `https://v6.db.transport.rest` and polls regularly.
- Elevator outages are inferred from live station departure remarks containing elevator/lift disruption signals.
- If the live feed is unavailable, the app automatically falls back to local mocked station data.
- To override with your own API, set `VITE_ELEVATOR_API_URL` in a local `.env` file.
- Optional: set `VITE_ELEVATOR_REFRESH_MS` (default: `30000`, min applied: `5000`).
- Optional: set `VITE_DB_TRANSPORT_REST_BASE` (default: `https://v6.db.transport.rest`).

Example `.env`:

```bash
VITE_ELEVATOR_REFRESH_MS=30000
VITE_DB_TRANSPORT_REST_BASE=https://v6.db.transport.rest
```

Expected API response (either format is supported):

```json
[
   { "id": "u2-potsdamer", "elevator": "outage", "outageNote": "Expected back in service: 26 Feb, 18:00" }
]
```

or

```json
{
   "stations": [
      { "id": "u2-potsdamer", "elevator": "outage", "outageNote": "Expected back in service: 26 Feb, 18:00" }
   ]
}
```

Supported status values map to app states as follows:

- `working`, `in_service`, `available`, `up` → `Working`
- `outage`, `out_of_service`, `down`, `unavailable` → `Outage`
- `none`, `no_elevator`, `not_available` → `No elevator`
