import * as React from "react";

import type { MapPoint } from "./boardDetails";
import { type ActionCall, type ApiFetch, notConnected, openSession } from "./boardRun";
import { placeKey, readTravelTable, travelRequest, type TravelTable } from "./boardTravel";
import { regionsOf, type TravelRegion } from "./boardTravelCoverage";

/**
 * The board's stored travel times for the places of the dates it draws (brief S17b; the lead's answer 7): read once a
 * load, after the rows show, with the board's own solve session and one call to Chrona (stored pairs only, never a
 * provider call), and again after a save or a new load. The table is held for the drag: a drag redraws from it with no
 * call. A failed session or read is a state the board shows with Try again, and it draws no travel (AGENTS.md 0.1). A
 * session refused because the environment has no Chrona connection is its own state, Not connected (brief S17, slice 1,
 * "A drop by hand" step 4): Try again can't help, and no lookup is asked. A read Chrona refuses because some places lie
 * in no region it has travel for, or in more than one, is a state of its own too (travel sources design, "Failure
 * states", Board load): it names those places, or the regions, and Try again can't help.
 * The store's road times are lengthened by the setup's travel time adjustment as they are read (`multiplier`).
 * Each read logs its places, calls and milliseconds, never a coordinate (AGENTS.md 6.1 and section 8).
 */
export type TravelState =
  | { readonly kind: "off" }
  | { readonly kind: "reading" }
  | { readonly kind: "ready"; readonly table: TravelTable }
  | { readonly kind: "failed" }
  | { readonly kind: "unconnected" }
  /** Some places lie in no region Chrona has travel for: `places` are those places as the store keys them (placeKey). */
  | { readonly kind: "outside"; readonly places: ReadonlySet<string> }
  /** The places lie in more than one region. */
  | { readonly kind: "regions"; readonly regions: readonly TravelRegion[] };

/**
 * A refused read as a coverage state: `travel_outside_coverage` names the places by their positions in the request the
 * board sent, `travel_regions_mixed` the regions. Undefined for any other refusal, and for one of the two whose list
 * can't be read: that read is then a failed read, never coverage with places of the board's own choosing.
 */
export function coverageState(failure: { readonly code?: string; readonly parameters?: Readonly<Record<string, unknown>> }, sent: readonly (readonly [number, number])[]): TravelState | undefined {
  if (failure.code === "travel_outside_coverage") {
    const positions = failure.parameters?.places;
    if (!Array.isArray(positions) || positions.length === 0) {
      return undefined;
    }
    const places = new Set<string>();
    for (const position of positions as unknown[]) {
      const at = typeof position === "number" && Number.isInteger(position) ? sent[position] : undefined;
      if (!at) {
        return undefined;
      }
      places.add(placeKey({ latitude: at[0], longitude: at[1] }));
    }
    return { kind: "outside", places };
  }
  if (failure.code === "travel_regions_mixed") {
    const regions = regionsOf(failure.parameters?.regions);
    return regions ? { kind: "regions", regions } : undefined;
  }
  return undefined;
}

/** The longest the session and the read wait together (the read's own call ends at API_TIMEOUT_MS). Agent design, not ruled. */
export const TRAVEL_READ_TIMEOUT_MS = 45_000;

const browserFetch: ApiFetch = (url, init) => fetch(url, { ...init, credentials: "omit" });

export function useBoardTravel(input: {
  readonly call: ActionCall;
  readonly recordId: string | undefined;
  /** Whether the setup plans travel and the rows are drawn: nothing is read before. */
  readonly on: boolean;
  /** The places of the dates drawn: the resources' ends and the work's locations. */
  readonly places: readonly MapPoint[];
  /** A count that rises after each save: the table is read again. */
  readonly saves: number;
  /** The setup's travel time adjustment's multiplier; absent while travel is off. */
  readonly multiplier: number | undefined;
  readonly api?: ApiFetch;
}): { readonly state: TravelState; readonly retry: () => void } {
  const { call, multiplier, on, places, recordId, saves } = input;
  const api = input.api ?? browserFetch;
  const [attempt, setAttempt] = React.useState(0);
  const [state, setState] = React.useState<TravelState>({ kind: "off" });
  // One read for one set of places: the key is the places as the store keys them, in order.
  const key = React.useMemo(() => [...new Set(places.map(placeKey))].sort().join(";"), [places]);
  const latest = React.useRef({ api, call, places });
  latest.current = { api, call, places };
  React.useEffect(() => {
    if (!on || recordId === undefined || multiplier === undefined) {
      setState({ kind: "off" });
      return undefined;
    }
    let live = true;
    setState({ kind: "reading" });
    const started = Date.now();
    const read = async (): Promise<TravelState> => {
      const session = await openSession(latest.current.call, recordId);
      if (!session.ok) {
        console.error(`Chrona Scheduler board: travel was not shown; the solve session was refused (${session.refusal.code}).`, session.refusal.message);
        return notConnected(session.refusal) ? { kind: "unconnected" } : { kind: "failed" };
      }
      const asked = latest.current.places;
      const table = await readTravelTable(latest.current.api, session.value, asked, multiplier);
      if (!table.ok) {
        console.error(`Chrona Scheduler board: travel was not shown; the stored travel times were not read (${table.failure.kind} ${table.failure.status} ${table.failure.code ?? ""}).`, table.failure.message);
        return coverageState(table.failure, travelRequest(asked).locations) ?? { kind: "failed" };
      }
      console.info(JSON.stringify({ event: "board.travel.read", places: table.value.size, calls: table.value.size < 2 ? 1 : 2, ms: Date.now() - started }));
      return { kind: "ready", table: table.value };
    };
    // The session and the read together end within their timeout: past it the line says travel couldn't be shown.
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<TravelState>((resolve) => {
      timer = setTimeout(() => {
        console.error(`Chrona Scheduler board: travel was not shown; no answer within ${TRAVEL_READ_TIMEOUT_MS / 1000} s.`);
        resolve({ kind: "failed" });
      }, TRAVEL_READ_TIMEOUT_MS);
    });
    Promise.race([read(), timeout])
      .finally(() => clearTimeout(timer))
      .then((next) => {
        if (live) setState(next);
        return null;
      })
      .catch((cause: unknown) => {
        console.error("Chrona Scheduler board: travel was not shown.", cause);
        if (live) setState({ kind: "failed" });
      });
    return () => {
      live = false;
    };
  }, [attempt, key, multiplier, on, recordId, saves]);
  const retry = React.useCallback(() => setAttempt((count) => count + 1), []);
  return { retry, state };
}
