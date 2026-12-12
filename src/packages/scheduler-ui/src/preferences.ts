/**
 * Per-user, per-view preference persistence. The package stays
 * storage-agnostic in its components (everything is controlled props);
 * hosts use this helper so the harness and the PCF adapter share one
 * implementation. The PCF scopes the key by context.userSettings.userId
 * plus the view-config row id - shared frontline devices must not leak
 * one user's preferences into the next login.
 *
 * The blob is versioned and unknown keys are preserved on save, so
 * future preferences (collapsed groups, panel state, ...) can join
 * without a migration.
 */

export interface SchedulerPreferencesV1 {
  /**
   * The layout the planner chose, for a host that lets the planner choose one (the board on a scheduler's record).
   * Absent for every host whose layout is the maker's setting.
   */
  readonly layout?: string;
  /**
   * What the planner colours the bars by, for a host that lets the planner choose (the board on a scheduler's
   * record). Absent for every host whose colours are the maker's setting.
   */
  readonly colorBy?: string;
  /** The zoom saved before zoom was kept per interval; a Day zoom now. */
  readonly pxPerHour?: number;
  /** The zoom the planner chose in each interval (day, week, month, span). */
  readonly zoomByInterval?: Readonly<Record<string, number>>;
  readonly resourceColumnWidth?: number;
  /** Workforce: the stats right of the Roster grid's last day, in order. */
  readonly rosterStats?: readonly string[];
  /** The Roster grid's collapsed groups, by the ids the host gave them. */
  readonly rosterCollapsed?: readonly string[];
  /** True folds the review's scorecard; the summary line stays. */
  readonly scorecardHidden?: boolean;
  readonly slotMinutes?: number;
  /** True filters the unscheduled panel to the visible window. */
  readonly unscheduledInViewOnly?: boolean;
  readonly unscheduledPanelWidth?: number;
  /** A host's panel beside the view (BoardExtension.viewPanel): whether the planner left it open, and its width. */
  readonly viewPanelOpen?: boolean;
  /** A host's header (BoardExtension.header): whether the planner left its open part open. Absent = the host's default. */
  readonly headerOpen?: boolean;
  readonly viewPanelWidth?: number;
  /** A host's note of the work its last applied plan could not reach by road, with that plan's run (the board control's; kept as given). */
  readonly noRoad?: { readonly runId?: string; readonly work: readonly string[]; readonly held: readonly string[] };
  readonly v: 1;
}

export interface PreferenceStore {
  readonly load: () => SchedulerPreferencesV1 | undefined;
  readonly save: (
    patch: Partial<Omit<SchedulerPreferencesV1, "v">>,
  ) => void;
}

type StorageLike = Pick<Storage, "getItem" | "setItem">;

function defaultStorage(): StorageLike | undefined {
  try {
    return typeof localStorage === "undefined" ? undefined : localStorage;
  } catch {
    // Some embedded webviews throw on access; preferences become inert.
    return undefined;
  }
}

export function createPreferenceStore(
  scopeKey: string,
  storage: StorageLike | undefined = defaultStorage(),
): PreferenceStore {
  const readRaw = (): Record<string, unknown> | undefined => {
    if (!storage) {
      return undefined;
    }
    try {
      const raw = storage.getItem(scopeKey);
      if (!raw) {
        return undefined;
      }
      const parsed: unknown = JSON.parse(raw);
      if (typeof parsed !== "object" || parsed === null) {
        return undefined;
      }
      return parsed as Record<string, unknown>;
    } catch {
      // Corrupt payloads are ignored, never fatal.
      return undefined;
    }
  };

  return {
    load: (): SchedulerPreferencesV1 | undefined => {
      const raw = readRaw();
      if (!raw || raw["v"] !== 1) {
        return undefined;
      }
      const pxPerHour = raw["pxPerHour"];
      const resourceColumnWidth = raw["resourceColumnWidth"];
      const slotMinutes = raw["slotMinutes"];
      const unscheduledInViewOnly = raw["unscheduledInViewOnly"];
      const unscheduledPanelWidth = raw["unscheduledPanelWidth"];
      const scorecardHidden = raw["scorecardHidden"];
      const viewPanelOpen = raw["viewPanelOpen"];
      const headerOpen = raw["headerOpen"];
      const viewPanelWidth = raw["viewPanelWidth"];
      const noRoadRaw = raw["noRoad"] as { runId?: unknown; work?: unknown; held?: unknown } | null | undefined;
      const noRoad =
        typeof noRoadRaw === "object" && noRoadRaw !== null && Array.isArray(noRoadRaw.work) && Array.isArray(noRoadRaw.held)
          ? { ...(typeof noRoadRaw.runId === "string" ? { runId: noRoadRaw.runId } : {}), held: noRoadRaw.held.filter((entry): entry is string => typeof entry === "string").slice(0, 500), work: noRoadRaw.work.filter((entry): entry is string => typeof entry === "string").slice(0, 500) }
          : undefined;
      const layout = raw["layout"];
      const colorBy = raw["colorBy"];
      const rosterStatsRaw = raw["rosterStats"];
      const rosterStats = Array.isArray(rosterStatsRaw)
        ? rosterStatsRaw
            .filter((entry): entry is string => typeof entry === "string")
            .slice(0, 40)
        : undefined;
      const collapsedRaw = raw["rosterCollapsed"];
      const rosterCollapsed = Array.isArray(collapsedRaw)
        ? collapsedRaw.filter((entry): entry is string => typeof entry === "string").slice(0, 200)
        : undefined;
      const zoomRaw = raw["zoomByInterval"];
      const zoomByInterval =
        typeof zoomRaw === "object" && zoomRaw !== null
          ? Object.fromEntries(
              Object.entries(zoomRaw as Record<string, unknown>).filter(
                (entry): entry is [string, number] =>
                  typeof entry[1] === "number" && Number.isFinite(entry[1]) && entry[1] > 0,
              ),
            )
          : undefined;
      return {
        ...(typeof layout === "string" && layout ? { layout } : {}),
        ...(typeof colorBy === "string" && colorBy ? { colorBy } : {}),
        ...(typeof pxPerHour === "number" ? { pxPerHour } : {}),
        ...(typeof resourceColumnWidth === "number"
          ? { resourceColumnWidth }
          : {}),
        ...(rosterCollapsed ? { rosterCollapsed } : {}),
        ...(rosterStats ? { rosterStats } : {}),
        ...(typeof scorecardHidden === "boolean" ? { scorecardHidden } : {}),
        ...(typeof slotMinutes === "number" ? { slotMinutes } : {}),
        ...(typeof unscheduledInViewOnly === "boolean"
          ? { unscheduledInViewOnly }
          : {}),
        ...(typeof unscheduledPanelWidth === "number"
          ? { unscheduledPanelWidth }
          : {}),
        ...(typeof viewPanelOpen === "boolean" ? { viewPanelOpen } : {}),
        ...(typeof headerOpen === "boolean" ? { headerOpen } : {}),
        ...(typeof viewPanelWidth === "number" ? { viewPanelWidth } : {}),
        ...(noRoad ? { noRoad } : {}),
        ...(zoomByInterval ? { zoomByInterval } : {}),
        v: 1,
      };
    },
    save: (patch): void => {
      if (!storage) {
        return;
      }
      try {
        // Merge over the raw blob so keys this version does not know
        // about survive a round trip.
        const next = { ...readRaw(), ...patch, v: 1 };
        storage.setItem(scopeKey, JSON.stringify(next));
      } catch {
        // Quota or privacy-mode failures degrade to session-only.
      }
    },
  };
}
