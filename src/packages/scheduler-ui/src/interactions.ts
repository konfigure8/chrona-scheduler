import { isPinned, isResizeLocked, isTimeLocked, keepsTime } from "./locks";
import { clampResizeEnd, clampResizeStart } from "./spans";
import { offsetToDate, snapDate } from "./timeAxis";
import type { SchedulerResource, SchedulerUiEvent, TimeWindow } from "./types";

export type DragKind = "assign" | "create" | "move" | "resizeEnd" | "resizeStart";

export interface DragSession {
  /** Pointer offset from the event start, in milliseconds, at drag begin. */
  readonly grabOffsetMs: number;
  readonly kind: DragKind;
  /**
   * Lane drags are a pure "who" gesture: the drop changes only the
   * resource and the shift keeps its own time, whatever the pointer
   * does along the time axis.
   */
  readonly preserveTime?: boolean;
  readonly sourceEvent?: SchedulerUiEvent;
}

export interface DragPointer {
  /** Horizontal canvas offset in pixels. */
  readonly left: number;
  readonly resourceId: string | undefined;
}

export interface DragResult {
  readonly end: Date;
  readonly resourceId: string;
  readonly start: Date;
}

/** A new item the board hands its host: from New event, or a range drawn on the grid. */
export interface CreateRequest {
  readonly end: Date;
  /** The row it was drawn on; absent on the unassigned row. */
  readonly resource?: SchedulerResource;
  readonly start: Date;
  /**
   * The band of grouped rows it was drawn in: the row's value in each grouping set the board shows, by set name (as an
   * item's groups are). Absent when the rows are not grouped or the row sits in no band (Ungrouped).
   */
  readonly groups?: Readonly<Record<string, string>>;
  /**
   * The required tags of the band it was made in (a Roster band grouped by a tag, such as a role): the new item starts
   * with them, so it lands in that band. Absent = none.
   */
  readonly requiredTags?: readonly string[];
  /**
   * A day picked, not a time range (a Roster day cell): start and end are the day's bounds on the board's clock, and the
   * host's form starts on that day with no times. Absent = the range is the item's times.
   */
  readonly dayOnly?: true;
}

export type ChangeVerdictKind = "allow" | "block" | "warn";

/**
 * One failed rule inside a verdict. `scope` says what the failure is
 * about: "item" failures (outside working hours) hold for every
 * candidate resource, "person" failures (missing skill, overlap,
 * restricted resource) depend on the proposed pairing. The dialog's
 * "Best options" ranks people by person-scoped results only.
 */
export interface RuleResult {
  readonly kind: "block" | "warn";
  readonly reason: string;
  readonly scope: "item" | "person";
}

export interface ChangeVerdict {
  readonly kind: ChangeVerdictKind;
  readonly reason?: string;
  /**
   * The reasons of `reason` one by one, in its order, where the host joins several into the one line: a layout that
   * checks many targets at once (a day's start times, gridTime.ts fitsOfDay) tells the reasons they share. Absent =
   * `reason` is one reason.
   */
  readonly reasons?: readonly string[];
  /**
   * With `block`, for a layout that tells one reason of many targets (a day's start times, gridTime.ts fitsOfDay;
   * agent design, not ruled): the proposed time is itself outside when the item may be done there, whatever else is
   * on the row (outside the resource's working hours, outside the item's time window). Such a time is further from
   * fitting than one refused for what is on the row.
   */
  readonly outsideTime?: true;
  /**
   * For the same layout (agent design, not ruled): a reason of `reasons` that names one thing of several alike (the
   * work it overlaps), by the same reason without the name ("Overlaps other work"). Several reasons with one such
   * general reason are told as it, once. A reason not listed has no other wording.
   */
  readonly reasonsInGeneral?: Readonly<Record<string, string>>;
  /**
   * With `block`: the host can't check the target yet (what the check reads is still being read). The drop is not
   * taken, and the layout draws the target as one that is not checked: the neutral outline, no mark, no reason. The
   * host gives a new `validateChange` once it can check, and the target aimed at is checked again (RestingCheck.again).
   */
  readonly pending?: true;
  /**
   * With `block`: the check could not be made, because something it reads failed or can't be read. `reason` says
   * what. It refuses the drop and says nothing of the place or the time aimed at: a layout that checks many times
   * (the Roster grid's day, gridTime.ts) never counts it as a time that does not fit.
   */
  readonly unchecked?: true;
  /**
   * With `block`, on a host that takes blocked changes (BoardExtension.takesBlockedChanges): this one the host does
   * not take, so the board refuses it as it does for a host without the switch (agent design, not ruled). A host
   * sets it for what its planner can't override, such as work that is pinned. Absent = the host takes the change.
   */
  readonly refused?: true;
  /**
   * With `block`, on a host that takes blocked changes: the host's planner can take this change anyway (the host asks
   * first), so the board draws the place it is aimed at as a warning, not as a refusal (shownKind; agent design, not
   * ruled). Absent = a block is drawn as a refusal, also where the host takes it and decides.
   */
  readonly anyway?: true;
  /** With `unchecked`: reads again what the check failed to read. The surface that says the failure offers it as Try again. */
  readonly retry?: () => void;
  /**
   * Every failed rule, worst first, when the host evaluates all rules
   * instead of stopping at the first failure. `kind`/`reason` stay
   * the aggregate headline so single-reason consumers keep working.
   */
  readonly results?: readonly RuleResult[];
}

export const allowVerdict: ChangeVerdict = { kind: "allow" };

/**
 * How long the pointer rests on one drop target before a drag checks it, in milliseconds (Matt 2026-11-26: "don't
 * evalate every cell dragged across, use a debounce timeout so only eval rules after that debounce timeout meaning
 * hte user has to stop dragging over a cell long enough and of course the eval on drop"). One value for every layout.
 */
export const DRAG_CHECK_REST_MS = 150;

/** A drop target as a drag aims at it: the same resource and the same time are the same target. */
export function dragTargetKey(result: DragResult, more = ""): string {
  return `${result.resourceId}|${result.start.getTime()}|${result.end.getTime()}|${more}`;
}

/** The target a drag is aimed at, told to the host as the target changes and before any check of it (onDragAim). */
export interface DragAim {
  /** The work dragged; absent while a new one is drawn. */
  readonly event?: SchedulerUiEvent;
  readonly result: DragResult;
  /**
   * The layout's own verdict of the target, where the target is a day and no one time (the Roster grid's cell for work
   * with no time: gridTime.ts, fitsOfDay): told once the day is checked, after the checks of its times, so the host's
   * line says the day's verdict and not that of the last time checked.
   */
  readonly verdict?: ChangeVerdict;
}

/**
 * A host that follows a drag itself (a line of its own that names the row) hears every change of the target here: the
 * target at once, with no verdict, and undefined when the drag leaves every target or ends. The verdict comes
 * through validateChange once the pointer has rested (RestingCheck) and at the drop. Absent = the host is not told.
 */
export type OnDragAim = (aim: DragAim | undefined) => void;

/**
 * The check of the target a drag rests on. `aim` is called for the target under the pointer on every move: it answers
 * that target's verdict once the pointer has rested on it for the rest time, and undefined until then. A target that
 * is not checked yet has no verdict: the layout draws its neutral outline with no mark and no reason, never another
 * target's verdict and never "allowed". Aiming at another target cancels the check that waits. The drop does not ask
 * here: it checks its own target then, as it always did.
 */
export interface RestingCheck {
  /**
   * @param key the target (dragTargetKey)
   * @param check the rules' check of that target, run once when the pointer has rested
   * @param show called with the verdict when the check has run, while the same target is still aimed at
   * @param fresh called at once when the target is another than the one aimed at before (the host's onDragAim)
   */
  aim(key: string, check: () => ChangeVerdict, show: (verdict: ChangeVerdict) => void, fresh?: () => void): ChangeVerdict | undefined;
  /**
   * The drag ended or left every target: nothing waits and nothing is remembered.
   * @param left called when a target was aimed at until now (the host's onDragAim with no target)
   */
  cancel(left?: () => void): void;
  /**
   * What the check reads changed (the host gave another check): the target aimed at, when it is checked already and
   * `when` holds for its verdict, is checked again now and shown.
   */
  again(when: (verdict: ChangeVerdict) => boolean): void;
}

export interface RestTimers {
  readonly set: (run: () => void, ms: number) => unknown;
  readonly clear: (timer: unknown) => void;
}

/*
 * The rest counts from the frame after the move, not from the move: drawing a new target takes the board time of its
 * own (on a large board as long as the rest itself), and that time is the board's, not the planner's pause. Measured at
 * 200 resources: counted from the move, nearly every row crossed was checked; counted from the frame, none.
 */
/** A rest's timer that fires this much late, in milliseconds, ran behind the board's own work. */
const REST_LATE_MS = 20;
/** How often a rest starts again because the board was busy: the check then runs whatever the board does. */
const REST_AGAIN_MOST = 3;

interface HostRest {
  frame?: number;
  timer?: ReturnType<typeof setTimeout>;
}

const hostTimers: RestTimers = {
  clear: (rest) => {
    const held = rest as HostRest;
    if (held.frame !== undefined) {
      cancelAnimationFrame(held.frame);
    }
    if (held.timer !== undefined) {
      clearTimeout(held.timer);
    }
  },
  set: (run, ms) => {
    const held: HostRest = {};
    if (typeof requestAnimationFrame !== "function" || typeof performance === "undefined") {
      held.timer = setTimeout(run, ms);
      return held;
    }
    let again = REST_AGAIN_MOST;
    const arm = (): void => {
      held.frame = undefined;
      const due = performance.now() + ms;
      held.timer = setTimeout(() => {
        held.timer = undefined;
        // Late: the board was busy for part of the rest, and a move may wait behind that work. The rest starts again,
        // a bounded number of times, so a busy board delays the check and never drops it.
        if (performance.now() - due > REST_LATE_MS && again > 0) {
          again -= 1;
          held.frame = requestAnimationFrame(arm);
          return;
        }
        run();
      }, ms);
    };
    held.frame = requestAnimationFrame(arm);
    return held;
  },
};

export function createRestingCheck(restMs: number = DRAG_CHECK_REST_MS, timers: RestTimers = hostTimers): RestingCheck {
  let aimed: { readonly key: string; verdict?: ChangeVerdict; check: () => ChangeVerdict; show: (verdict: ChangeVerdict) => void } | undefined;
  let timer: unknown;
  const stop = (): void => {
    if (timer !== undefined) {
      timers.clear(timer);
      timer = undefined;
    }
  };
  return {
    aim(key, check, show, fresh) {
      if (aimed?.key === key) {
        // The same target: the check that waits runs with what the latest move saw of it.
        aimed.check = check;
        aimed.show = show;
        return aimed.verdict;
      }
      stop();
      const target: NonNullable<typeof aimed> = { check, key, show };
      aimed = target;
      fresh?.();
      timer = timers.set(() => {
        timer = undefined;
        if (aimed !== target) {
          return;
        }
        target.verdict = target.check();
        target.show(target.verdict);
      }, restMs);
      return undefined;
    },
    cancel(left) {
      stop();
      const was = aimed;
      aimed = undefined;
      if (was) {
        left?.();
      }
    },
    again(when) {
      if (aimed?.verdict === undefined || !when(aimed.verdict)) {
        return;
      }
      aimed.verdict = aimed.check();
      aimed.show(aimed.verdict);
    },
  };
}

/**
 * Whether dragged work does not fit a resource (an extension's fit rule), worked out once for each resource of one
 * drag: the answer depends only on the rule, the resource and the work dragged, and a layout asks it for every row on
 * every render while the drag lasts. Another rule or other work starts again.
 */
export function createMisfitMemo<Resource extends object, Work extends object>(): (
  fit: { readonly missing: (resource: Resource, work: Work) => readonly unknown[] },
  work: Work,
  resource: Resource,
) => boolean {
  let held: { readonly fit: object; readonly work: Work; readonly answers: WeakMap<Resource, boolean> } | undefined;
  return (fit, work, resource) => {
    if (!held || held.fit !== fit || held.work !== work) {
      held = { answers: new WeakMap(), fit, work };
    }
    let answer = held.answers.get(resource);
    if (answer === undefined) {
      answer = fit.missing(resource, work).length > 0;
      held.answers.set(resource, answer);
    }
    return answer;
  };
}

/**
 * True when a shift's hover card takes the pointer and stays a moment after the pointer leaves the shift: its mark
 * offers an action (BoardExtension.shiftMark's action, such as "See history"). Without one, the card is read-only and
 * closes as the pointer leaves, as it always has.
 */
export function hoverCardKeeps(mark: { readonly action?: unknown } | undefined): boolean {
  return mark?.action !== undefined;
}

/**
 * What a double-click, or Enter, on an item opens. True = the record's own form: the host asked for it
 * (SchedulerSurfaceProps.openRecordOnDoubleClick) and can open records (onOpenRecord). False = the board's own dialog,
 * as for every host that does not ask.
 */
export function itemOpensRecord(host: { readonly onOpenRecord?: unknown; readonly openRecordOnDoubleClick?: boolean }): boolean {
  return host.openRecordOnDoubleClick === true && host.onOpenRecord !== undefined;
}

/**
 * What a press of the main button on a bar starts. "drag": the board can be edited (its layout then handles a pinned
 * bar's press as a pick). "pick": a read-only board whose host asks for picks (SchedulerSurfaceProps.pickReadOnly):
 * the press is noted, so the click that follows selects the bar and reports it, and nothing can be dragged. "none": a
 * read-only board of a host that does not ask, where a bar takes no click, as before.
 */
export function barPress(editable: boolean, pickReadOnly: boolean | undefined): "drag" | "pick" | "none" {
  if (editable) {
    return "drag";
  }
  return pickReadOnly === true ? "pick" : "none";
}

/**
 * True when a resource's name opens the resource's own record on a double-click and on Enter: the host gave a way to
 * open it (SchedulerSurfaceProps.onOpenResource). False for every host that gives none: a name is no control, takes no
 * focus and answers no double-click, as before.
 */
export function resourceOpens(host: { readonly onOpenResource?: unknown }): boolean {
  return host.onOpenResource !== undefined;
}

/**
 * What a resource's name cell carries when names open records (resourceOpens): it takes focus, so Enter can open it.
 * Nothing otherwise, so the cell is drawn as it always was.
 */
export function resourceNameProps(opens: boolean): { readonly tabIndex?: 0 } {
  return opens ? { tabIndex: 0 } : {};
}

/**
 * Whether the board takes edits (BoardState.canEdit), and the host's reason when the host locked it (BoardState
 * lockReason). A proposal under review, a running solve or its live view stop edits too, but are no lock: their own
 * state says why, so they carry no lock reason. A lock reason without the lock (editable not false) is none.
 */
export function boardEditing(input: {
  readonly editable?: boolean;
  readonly live: boolean;
  readonly lockReason?: string;
  readonly reviewing: boolean;
  readonly solving: boolean;
}): { readonly canEdit: boolean; readonly lockReason?: string } {
  const locked = input.editable === false;
  return {
    canEdit: !locked && !input.reviewing && !input.live && !input.solving,
    ...(locked && input.lockReason !== undefined ? { lockReason: input.lockReason } : {}),
  };
}

/**
 * True when the board refuses a change itself: its rules block it and
 * the host has not asked for blocked changes (BoardExtension
 * takesBlockedChanges). With the switch on, the change goes to the host
 * with its block verdict and the host decides. A block the host says
 * it does not take, one it can't check yet and one whose check failed are
 * refused on every host (neverTaken).
 */
export function refusesChange(
  verdict: ChangeVerdict | undefined,
  takesBlockedChanges: boolean | undefined,
): boolean {
  return verdict?.kind === "block" && (takesBlockedChanges !== true || neverTaken(verdict));
}

/**
 * How the board draws the place a change is aimed at: the verdict's kind, but a block the host's planner can take
 * anyway (ChangeVerdict.anyway, on a host that takes blocked changes) is drawn as a warning. What the board refuses
 * itself (refusesChange) stays a block. The verdict the host is handed is unchanged.
 */
export function shownKind(
  verdict: ChangeVerdict,
  takesBlockedChanges: boolean | undefined,
): ChangeVerdict["kind"] {
  return verdict.kind === "block" && verdict.anyway === true && !refusesChange(verdict, takesBlockedChanges) ? "warn" : verdict.kind;
}

/**
 * A block no host takes, also one that takes blocked changes (agent design, not ruled): the host says it refuses the
 * change itself (ChangeVerdict.refused), can't check it yet (pending), or the check failed (unchecked; AGENTS.md 0.1).
 * In a set of changes such a member vetoes the set, also behind a member the host would take.
 */
function neverTaken(verdict: ChangeVerdict): boolean {
  return verdict.refused === true || verdict.pending === true || verdict.unchecked === true;
}

/**
 * Fold rule results into the aggregate verdict: any block blocks,
 * else any warn warns; the headline reason is the first result of the
 * worst kind. Hosts that evaluate every rule build their verdict here
 * so aggregation cannot drift between hosts.
 */
export function aggregateVerdict(
  results: readonly RuleResult[],
): ChangeVerdict {
  if (results.length === 0) {
    return allowVerdict;
  }
  const blocks = results.filter((result) => result.kind === "block");
  const ordered = [...blocks, ...results.filter((r) => r.kind === "warn")];
  const worst = ordered[0];
  if (!worst) {
    return allowVerdict;
  }
  return { kind: worst.kind, reason: worst.reason, results: ordered };
}

/**
 * Host-pluggable rule seam. The package renders verdicts; the host (and
 * ultimately the solver) owns the rules - skills, availability, labor law,
 * travel feasibility all flow through this one callback.
 */
export type ValidateChange = (
  event: SchedulerUiEvent | undefined,
  proposed: DragResult,
) => ChangeVerdict;

export interface DragGeometry {
  readonly pxPerHour: number;
  readonly snapMinutes: number;
  readonly window: TimeWindow;
}

const minimumDurationMs = 5 * 60_000;

export function beginMoveSession(
  event: SchedulerUiEvent,
  pointerLeft: number,
  geometry: DragGeometry,
): DragSession {
  const pointerDate = offsetToDate(
    pointerLeft,
    geometry.window,
    geometry.pxPerHour,
  );
  return {
    grabOffsetMs: pointerDate.getTime() - event.start.getTime(),
    kind: "move",
    sourceEvent: event,
  };
}

export function beginResizeSession(
  event: SchedulerUiEvent,
  edge: "end" | "start",
): DragSession {
  return {
    grabOffsetMs: 0,
    kind: edge === "start" ? "resizeStart" : "resizeEnd",
    sourceEvent: event,
  };
}

export function beginCreateSession(
  anchorLeft: number,
  geometry: DragGeometry,
): DragSession {
  const anchor = snapDate(
    offsetToDate(anchorLeft, geometry.window, geometry.pxPerHour),
    geometry.snapMinutes,
  );
  return {
    grabOffsetMs: anchor.getTime(),
    kind: "create",
    sourceEvent: undefined,
  };
}

export function beginAssignSession(event: SchedulerUiEvent): DragSession {
  return {
    grabOffsetMs: 0,
    kind: "assign",
    sourceEvent: event,
  };
}

/** Assign drag from an unscheduled lane bar: row changes, time stays. */
export function beginLaneAssignSession(
  event: SchedulerUiEvent,
): DragSession {
  return {
    grabOffsetMs: 0,
    kind: "assign",
    preserveTime: true,
    sourceEvent: event,
  };
}

export function computeDragResult(
  session: DragSession,
  pointer: DragPointer,
  geometry: DragGeometry,
): DragResult | undefined {
  const pointerDate = offsetToDate(
    pointer.left,
    geometry.window,
    geometry.pxPerHour,
  );

  if (session.kind === "create") {
    if (!pointer.resourceId) {
      return undefined;
    }
    const anchor = new Date(session.grabOffsetMs);
    const moving = snapDate(pointerDate, geometry.snapMinutes);
    const [start, end] =
      moving.getTime() >= anchor.getTime() ? [anchor, moving] : [moving, anchor];
    return {
      end: enforceMinimumEnd(start, end),
      resourceId: pointer.resourceId,
      start,
    };
  }

  const event = session.sourceEvent;
  if (!event) {
    return undefined;
  }
  const resourceId = pointer.resourceId ?? event.resourceId;

  // A pinned shift never changes; isDragLocked stops its drag before it starts.
  if (isPinned(event)) {
    return { end: event.end, resourceId: event.resourceId, start: event.start };
  }

  if (session.kind === "move" || session.kind === "assign") {
    // Lane drags preserve time by construction; so does an item whose host says a drag changes its row only.
    if (session.preserveTime || keepsTime(event)) {
      return {
        end: event.end,
        resourceId,
        start: event.start,
      };
    }
    const start = snapDate(
      new Date(pointerDate.getTime() - session.grabOffsetMs),
      geometry.snapMinutes,
    );
    const durationMs = event.end.getTime() - event.start.getTime();
    return {
      end: new Date(start.getTime() + durationMs),
      resourceId,
      start,
    };
  }

  // An item whose host says what a drag may change keeps its length: an edge drag changes nothing.
  if (isResizeLocked(event)) {
    return { end: event.end, resourceId: event.resourceId, start: event.start };
  }

  if (session.kind === "resizeStart") {
    const start = snapDate(pointerDate, geometry.snapMinutes);
    const boundedStart =
      start.getTime() >= event.end.getTime()
        ? new Date(event.end.getTime() - minimumDurationMs)
        : start;
    return {
      end: event.end,
      resourceId: event.resourceId,
      start: clampResizeStart(event, boundedStart, geometry.snapMinutes),
    };
  }

  const end = snapDate(pointerDate, geometry.snapMinutes);
  const boundedEnd =
    end.getTime() <= event.start.getTime()
      ? new Date(event.start.getTime() + minimumDurationMs)
      : end;
  return {
    end: clampResizeEnd(event, boundedEnd, geometry.snapMinutes),
    resourceId: event.resourceId,
    start: event.start,
  };
}

/**
 * Cell-based drop (roster and month grids): moves the event by whole days
 * preserving time-of-day and duration, optionally reassigning the resource.
 * Day arithmetic goes through setDate so daylight-saving transitions keep
 * wall-clock times.
 */
export function computeCellDropResult(
  event: SchedulerUiEvent,
  dayDelta: number,
  targetResourceId?: string,
): DragResult {
  // A pinned shift never changes.
  if (isPinned(event)) {
    return { end: event.end, resourceId: event.resourceId, start: event.start };
  }
  // An item whose host says a drag changes its row only keeps its day: the drop changes the resource.
  if (keepsTime(event)) {
    return { end: event.end, resourceId: targetResourceId ?? event.resourceId, start: event.start };
  }
  const start = new Date(event.start.getTime());
  start.setDate(start.getDate() + dayDelta);
  const end = new Date(event.end.getTime());
  end.setDate(end.getDate() + dayDelta);
  return {
    end,
    resourceId: targetResourceId ?? event.resourceId,
    start,
  };
}

export function dragResultChangesEvent(
  event: SchedulerUiEvent,
  result: DragResult,
): boolean {
  return (
    event.start.getTime() !== result.start.getTime() ||
    event.end.getTime() !== result.end.getTime() ||
    event.resourceId !== result.resourceId
  );
}

function enforceMinimumEnd(start: Date, end: Date): Date {
  return end.getTime() - start.getTime() < minimumDurationMs
    ? new Date(start.getTime() + minimumDurationMs)
    : end;
}

/** One proposed event mutation with its validation verdict. */
export interface TimelineChange {
  readonly event: SchedulerUiEvent | undefined;
  readonly result: DragResult;
  /** Set when a dialog save renamed the item. */
  readonly title?: string;
  /** Set when a dialog save changed editable fields: the new values by field key. */
  readonly fields?: Readonly<Record<string, string>>;
  readonly verdict: ChangeVerdict;
}

export type OffsetUnit = "days" | "hours" | "weeks";

export interface OffsetSpec {
  readonly amount: number;
  /** 1 = later, -1 = earlier. */
  readonly direction: 1 | -1;
  readonly unit: OffsetUnit;
}

/**
 * "Move to..." engine: shifts every unpinned event by the same offset.
 * Day/week arithmetic goes through setDate so wall-clock times survive
 * daylight-saving transitions; hours are exact instants. Any blocked
 * member vetoes the whole move.
 */
export function buildOffsetChanges(
  events: readonly SchedulerUiEvent[],
  spec: OffsetSpec,
  validateChange: ValidateChange | undefined,
): {
  readonly blocked: ChangeVerdict | undefined;
  readonly changes: readonly TimelineChange[];
} {
  const changes: TimelineChange[] = [];
  let blocked: ChangeVerdict | undefined;
  const shift = (date: Date): Date => {
    const next = new Date(date.getTime());
    if (spec.unit === "hours") {
      next.setTime(next.getTime() + spec.direction * spec.amount * 3_600_000);
      return next;
    }
    const days = spec.amount * (spec.unit === "weeks" ? 7 : 1);
    next.setDate(next.getDate() + spec.direction * days);
    return next;
  };
  for (const event of events) {
    // A pinned member stays where it is, and so does one that keeps its time.
    if (isTimeLocked(event)) {
      continue;
    }
    const proposed: DragResult = {
      end: shift(event.end),
      resourceId: event.resourceId,
      start: shift(event.start),
    };
    const verdict = validateChange?.(event, proposed) ?? allowVerdict;
    if (verdict.kind === "block" && (!blocked || (neverTaken(verdict) && !neverTaken(blocked)))) {
      blocked = verdict;
    }
    changes.push({ event, result: proposed, verdict });
  }
  return { blocked, changes };
}

/**
 * "Reassign to..." engine: moves every unpinned event onto the target
 * resource keeping its times. Members already there drop out as no-ops;
 * any blocked member (e.g. a missing skill) vetoes the whole action.
 */
export function buildReassignChanges(
  events: readonly SchedulerUiEvent[],
  targetResourceId: string,
  validateChange: ValidateChange | undefined,
): {
  readonly blocked: ChangeVerdict | undefined;
  readonly changes: readonly TimelineChange[];
} {
  const changes: TimelineChange[] = [];
  let blocked: ChangeVerdict | undefined;
  for (const event of events) {
    // A pinned member keeps its person.
    if (isPinned(event) || event.resourceId === targetResourceId) {
      continue;
    }
    const proposed: DragResult = {
      end: event.end,
      resourceId: targetResourceId,
      start: event.start,
    };
    const verdict = validateChange?.(event, proposed) ?? allowVerdict;
    if (verdict.kind === "block" && (!blocked || (neverTaken(verdict) && !neverTaken(blocked)))) {
      blocked = verdict;
    }
    changes.push({ event, result: proposed, verdict });
  }
  return { blocked, changes };
}

/**
 * Group move: the dragged event takes its full drop result
 * (including a row change); the other selected events shift by the same
 * time delta on their own rows. Any blocked member vetoes the whole
 * drop. Pinned partners sit the move out entirely - a pin means "this
 * assignment does not change".
 */
export function buildGroupChanges(
  source: SchedulerUiEvent,
  result: DragResult,
  partners: readonly SchedulerUiEvent[],
  validateChange: ValidateChange | undefined,
): {
  readonly blocked: ChangeVerdict | undefined;
  readonly changes: readonly TimelineChange[];
} {
  const deltaMs = result.start.getTime() - source.start.getTime();
  const changes: TimelineChange[] = [];
  let blocked: ChangeVerdict | undefined;

  const push = (event: SchedulerUiEvent, proposed: DragResult): void => {
    const verdict = validateChange?.(event, proposed) ?? allowVerdict;
    if (verdict.kind === "block" && (!blocked || (neverTaken(verdict) && !neverTaken(blocked)))) {
      blocked = verdict;
    }
    changes.push({ event, result: proposed, verdict });
  };

  push(source, result);
  for (const partner of partners) {
    // Pinned partners stay where they are.
    if (partner.id === source.id || isPinned(partner)) {
      continue;
    }
    push(partner, {
      end: new Date(partner.end.getTime() + deltaMs),
      resourceId: partner.resourceId,
      start: new Date(partner.start.getTime() + deltaMs),
    });
  }
  return { blocked, changes };
}
