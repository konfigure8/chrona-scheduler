import * as React from "react";

import {
  buildOffsetChanges,
  buildReassignChanges,
  dragResultChangesEvent,
  refusesChange,
  shownKind,
  type OffsetUnit,
  type TimelineChange,
  type ValidateChange,
} from "./interactions";
import { useBoardExtension, type ResourceFit } from "./extension";
import { DialogLayer } from "./dialogLayer";
import { formatString, useSchedulerStrings } from "./strings";
import type { SchedulerResource, SchedulerUiEvent } from "./types";

export type GroupActionKind = "move" | "reassign";

export interface GroupActionDialogProps {
  /** Unpinned, scheduled targets the action applies to. */
  readonly events: readonly SchedulerUiEvent[];
  readonly kind: GroupActionKind;
  readonly onApply: (changes: readonly TimelineChange[]) => void;
  readonly onClose: () => void;
  readonly resources: readonly SchedulerResource[];
  readonly validateChange?: ValidateChange;
}

/**
 * Field Service-style explicit group actions: "Move to..." shifts the
 * selection by a typed offset (no pixels involved - the target can be
 * off-screen); "Reassign to..." moves it onto another resource. The
 * verdict preview is LIVE - a blocked choice shows its reason before
 * Apply, and the reassign picker sorts eligible resources first with
 * mismatches annotated (never hidden: allow/warn/block stays the
 * host's rule, exactly like drag hatching).
 */
export function GroupActionDialog(props: GroupActionDialogProps): JSX.Element {
  const { events, kind, onApply, onClose, resources, validateChange } = props;
  const strings = useSchedulerStrings();
  const fit = useBoardExtension()?.fit;
  // A host that takes blocked changes decides at Apply; the blocked line still shows.
  const takesBlockedChanges = useBoardExtension()?.takesBlockedChanges;
  // Without a fit judgement everyone fits, in the board's order.
  const rankedResources = React.useMemo(
    (): readonly ResourceFit[] =>
      fit
        ? fit.rank(resources, events)
        : resources.map((resource) => ({ misfits: 0, missing: [], resource })),
    [fit, resources, events],
  );
  const [amount, setAmount] = React.useState(1);
  const [unit, setUnit] = React.useState<OffsetUnit>("days");
  const [direction, setDirection] = React.useState<1 | -1>(1);
  const [resourceId, setResourceId] = React.useState(
    () => rankedResources[0]?.resource.id ?? "",
  );

  React.useEffect(() => {
    const handleKey = (keyEvent: KeyboardEvent): void => {
      if (keyEvent.key === "Escape") {
        onClose();
      }
    };
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [onClose]);

  const outcome = React.useMemo(
    () =>
      kind === "move"
        ? buildOffsetChanges(
            events,
            { amount: Math.max(1, Math.round(amount)), direction, unit },
            validateChange,
          )
        : buildReassignChanges(events, resourceId, validateChange),
    [kind, events, amount, direction, unit, resourceId, validateChange],
  );
  const warning = outcome.blocked
    ? undefined
    : outcome.changes.find(
        (change) => change.verdict.kind === "warn" && change.verdict.reason,
      )?.verdict.reason;
  // A block the host's planner can take anyway (ChangeVerdict.anyway, interactions.ts shownKind) is told as a note, as
  // the place a drag is aimed at shows it: Apply is on, and "Not allowed" would say otherwise. Without it nothing changes.
  const taken = outcome.blocked !== undefined && shownKind(outcome.blocked, takesBlockedChanges) === "warn" ? (outcome.blocked.reason ?? strings.dialogNotAllowed) : undefined;
  // The reason line's place has a name, so Apply can say why it is refused or noted.
  const reasonId = React.useRef(
    `chrona-dialog-reason-${Math.random().toString(36).slice(2)}`,
  ).current;

  const apply = (): void => {
    if (refusesChange(outcome.blocked, takesBlockedChanges)) {
      return;
    }
    const effective = outcome.changes.filter(
      (change) =>
        change.event && dragResultChangesEvent(change.event, change.result),
    );
    if (effective.length > 0) {
      onApply(effective);
    }
    onClose();
  };

  const optionLabel = (
    entry: (typeof rankedResources)[number],
  ): string => {
    if (entry.misfits === 0 || !fit) {
      return entry.resource.name;
    }
    return `${entry.resource.name} - ${fit.rankNote(entry, events.length)}`;
  };

  const title =
    kind === "move" ? strings.moveDialogTitle : strings.reassignDialogTitle;

  return (
    <DialogLayer role="presentation">
      <div aria-label={title} aria-modal="true" className="chrona-sched__dialog" role="dialog">
        <div className="chrona-sched__dialog-header">
          <span className="chrona-sched__dialog-title">{title}</span>
          <button
            aria-label={strings.close}
            className="chrona-sched__dialog-close"
            onClick={onClose}
            type="button"
          >
            ×
          </button>
        </div>
        <div className="chrona-sched__dialog-body">
          <p className="chrona-sched__dialog-count">
            {events.length === 1
              ? (events[0]?.title ?? "")
              : formatString(strings.itemsCount, { count: events.length })}
          </p>
          {kind === "move" ? (
            <>
              <label className="chrona-sched__dialog-field">
                <span>{strings.moveAmount}</span>
                <input
                  min={1}
                  onChange={(changeEvent) =>
                    setAmount(Number(changeEvent.target.value) || 1)
                  }
                  type="number"
                  value={amount}
                />
              </label>
              <label className="chrona-sched__dialog-field">
                <span>{strings.moveUnit}</span>
                <select
                  onChange={(changeEvent) =>
                    setUnit(changeEvent.target.value as OffsetUnit)
                  }
                  value={unit}
                >
                  <option value="hours">{strings.unitHours}</option>
                  <option value="days">{strings.unitDays}</option>
                  <option value="weeks">{strings.unitWeeks}</option>
                </select>
              </label>
              <label className="chrona-sched__dialog-field">
                <span>{strings.moveDirection}</span>
                <select
                  onChange={(changeEvent) =>
                    setDirection(
                      changeEvent.target.value === "earlier" ? -1 : 1,
                    )
                  }
                  value={direction === 1 ? "later" : "earlier"}
                >
                  <option value="later">{strings.directionLater}</option>
                  <option value="earlier">{strings.directionEarlier}</option>
                </select>
              </label>
            </>
          ) : (
            <label className="chrona-sched__dialog-field">
              <span>{strings.assignedTo}</span>
              <select
                onChange={(changeEvent) =>
                  setResourceId(changeEvent.target.value)
                }
                value={resourceId}
              >
                {rankedResources.map((entry) => (
                  <option key={entry.resource.id} value={entry.resource.id}>
                    {optionLabel(entry)}
                  </option>
                ))}
              </select>
            </label>
          )}
          {/* The reason line's place is kept, so the dialog stays as tall when a choice is refused or noted. */}
          <div className="chrona-sched__dialog-reason" id={reasonId}>
            {taken !== undefined ? (
              <p className="chrona-sched__dialog-warn" role="status">
                {formatString(strings.noticeWarning, { reason: taken })}
              </p>
            ) : outcome.blocked ? (
              <p className="chrona-sched__dialog-block" role="alert">
                {outcome.blocked.reason
                  ? formatString(strings.noticeBlocked, {
                      reason: outcome.blocked.reason,
                    })
                  : strings.dialogNotAllowed}
              </p>
            ) : null}
            {warning ? (
              <p className="chrona-sched__dialog-warn" role="status">
                {formatString(strings.noticeWarning, { reason: warning })}
              </p>
            ) : null}
          </div>
        </div>
        <div className="chrona-sched__dialog-actions">
          <button onClick={onClose} type="button">
            {strings.cancel}
          </button>
          <button
            aria-describedby={outcome.blocked || warning ? reasonId : undefined}
            className="chrona-sched__dialog-primary"
            disabled={refusesChange(outcome.blocked, takesBlockedChanges)}
            onClick={apply}
            type="button"
          >
            {strings.apply}
          </button>
        </div>
      </div>
    </DialogLayer>
  );
}
