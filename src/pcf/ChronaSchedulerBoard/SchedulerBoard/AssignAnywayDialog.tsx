import * as React from "react";
import { makeStyles, mergeClasses, tokens } from "@fluentui/react-components";
import { Info16Regular, Warning24Regular } from "@fluentui/react-icons";

import { DialogLayer, type SchedulerStrings } from "@chrona/scheduler-ui";

import { DialogHeader, useRunStyles } from "./RunDialogs";
import { boardScrollbar } from "./boardScrollbar";
import type { BoardWords } from "./boardStrings";

/*
 * Assign anyway on Chrona Scheduler's board (Matt 2026-12-10: "workforce let's overrides happend for manual drops which
 * makes sense because of life's full of exceptions we need to allow for that", "overlap can be overridden", "no reason
 * record"; the dialog is agent design, not ruled): a drop, Reassign or Move to that the check blocks, and a planner can
 * take anyway, opens this dialog instead of being refused. It names the work item, the resource and when, lists every
 * rule the placement breaks in the board's own reasons, and says what the next Auto Schedule does with it: kept, where
 * the save pins it; maybe moved, where the setup maps no Pinned field; nothing in a scheduler planned by hand. No
 * reason is asked and nothing is stored. It says nothing of the other work the placement overlaps, and the save pins
 * the taken work only (Matt 2026-12-10: "do nothing - this is the scheduler person's job to worry about - maybe the
 * intent is to overlap and then run the optimizer so the other jobs move? KISS"). Cancel leaves the board as it was;
 * Assign anyway closes the dialog and the board's own save runs, with its busy overlay, its timeout and its refusal
 * notice.
 *
 * The Dialog pattern (the fluent2-design skill): the board's DialogLayer, the run dialogs' frame, header and footer,
 * one column 560 px wide. Its content is known when it opens, so the body is as tall as its lines, up to the window.
 */

/** One work item of the change, with every rule its new placement breaks. */
export interface AnywayItem {
  readonly id: string;
  /** The work item's label, and the resource it goes to. */
  readonly name: string;
  readonly resource: string;
  /** When it will be, as the drag line writes a day and its times ("Tue 17 Nov 8:35am‑9:50am"). Absent for work with no time. */
  readonly when?: string;
  /** The reasons, each as the drag line says it. */
  readonly reasons: readonly string[];
}

export interface AssignAnywayDialogProps {
  readonly items: readonly AnywayItem[];
  /** What the next Auto Schedule does with the work: kept (the save pins it), maybe moved (no Pinned field), or no line (no runs). */
  readonly next: "pins" | "mayMove" | undefined;
  readonly words: BoardWords;
  readonly strings: Pick<SchedulerStrings, "cancel" | "close">;
  readonly onCancel: () => void;
  readonly onConfirm: () => void;
}

const useStyles = makeStyles({
  body: {
    boxSizing: "border-box",
    display: "flex",
    flexDirection: "column",
    flexShrink: 1,
    maxHeight: "calc(100vh - 160px)",
    minHeight: "120px",
    overflowY: "auto",
    ...boardScrollbar("self"),
    paddingBottom: tokens.spacingVerticalL,
    paddingLeft: tokens.spacingHorizontalL,
    paddingRight: tokens.spacingHorizontalL,
    paddingTop: tokens.spacingVerticalL,
    rowGap: tokens.spacingVerticalM,
  },
  badge: {
    backgroundColor: tokens.colorStatusWarningBackground1,
    color: tokens.colorStatusWarningForeground1,
  },
  lead: {
    alignItems: "flex-start",
    columnGap: tokens.spacingHorizontalS,
    display: "flex",
    fontSize: tokens.fontSizeBase300,
    lineHeight: tokens.lineHeightBase300,
    margin: 0,
  },
  // The context line: what the dialog acts on and when, two lines at most (the whole is its title).
  context: {
    display: "-webkit-box",
    overflowX: "hidden",
    overflowY: "hidden",
    WebkitBoxOrient: "vertical",
    WebkitLineClamp: "2",
  },
  section: {
    display: "flex",
    flexDirection: "column",
    rowGap: tokens.spacingVerticalXS,
  },
  heading: {
    color: tokens.colorNeutralForeground3,
    fontSize: tokens.fontSizeBase200,
    lineHeight: tokens.lineHeightBase200,
  },
  rules: {
    display: "flex",
    flexDirection: "column",
    fontSize: tokens.fontSizeBase300,
    lineHeight: tokens.lineHeightBase300,
    listStyleType: "disc",
    margin: 0,
    paddingLeft: tokens.spacingHorizontalXXL,
    rowGap: tokens.spacingVerticalXXS,
  },
  next: {
    alignItems: "flex-start",
    color: tokens.colorNeutralForeground2,
    columnGap: tokens.spacingHorizontalS,
    display: "flex",
    fontSize: tokens.fontSizeBase300,
    lineHeight: tokens.lineHeightBase300,
    margin: 0,
  },
  nextGlyph: {
    flexShrink: 0,
    marginTop: "2px",
  },
});

let nextDialogId = 0;

export function AssignAnywayDialog(props: AssignAnywayDialogProps): JSX.Element {
  const { items, words } = props;
  const run = useRunStyles();
  const styles = useStyles();
  const ids = React.useRef(`scheduler-board-anyway-${(nextDialogId += 1)}`).current;
  const several = items.length > 1;
  const said = (one: AnywayItem): string => [one.name, one.resource, ...(one.when === undefined ? [] : [one.when])].join(" · ");
  const context = several ? items.map((one) => one.name).join(", ") : items.map(said).join("");
  const next = props.next === undefined ? undefined : props.next === "pins" ? (several ? words.sbAnywayPinsMany : words.sbAnywayPins) : several ? words.sbAnywayMayMoveMany : words.sbAnywayMayMove;
  return (
    <DialogLayer onEscape={props.onCancel}>
      <div aria-describedby={`${ids}-lead`} aria-labelledby={`${ids}-title ${ids}-subtitle`} aria-modal="true" className={mergeClasses("chrona-sched__dialog", run.dialog)} data-testid="scheduler-board-anyway" role="dialog">
        <DialogHeader
          close={props.strings.close}
          icon={<Warning24Regular />}
          ids={ids}
          onClose={props.onCancel}
          styles={{ ...run, badge: mergeClasses(run.badge, styles.badge), subtitle: mergeClasses(run.subtitle, styles.context) }}
          subtitle={context}
          subtitleTitle={context}
          title={words.sbAnywayTitle}
        />
        <div className={styles.body}>
          <p className={styles.lead} id={`${ids}-lead`}>
            <span>{words.sbAnywayLead}</span>
          </p>
          {items.map((one) => (
            <section className={styles.section} data-testid="scheduler-board-anyway-item" data-work={one.id} key={one.id}>
              {several ? <span className={styles.heading}>{said(one)}</span> : null}
              <ul className={styles.rules}>
                {one.reasons.map((reason) => (
                  <li data-testid="scheduler-board-anyway-rule" key={reason}>
                    {reason}
                  </li>
                ))}
              </ul>
            </section>
          ))}
          {next === undefined ? null : (
            <p className={styles.next} data-next={props.next} data-testid="scheduler-board-anyway-next">
              <Info16Regular aria-hidden="true" className={styles.nextGlyph} />
              <span>{next}</span>
            </p>
          )}
        </div>
        <div className={mergeClasses("chrona-sched__dialog-actions", run.footer)}>
          <span className={run.note} />
          <button className={run.footerButton} data-testid="scheduler-board-anyway-cancel" onClick={props.onCancel} type="button">
            {props.strings.cancel}
          </button>
          <button className={mergeClasses("chrona-sched__dialog-primary", run.footerButton)} data-testid="scheduler-board-anyway-go" onClick={props.onConfirm} type="button">
            {words.sbAnywayTitle}
          </button>
        </div>
      </div>
    </DialogLayer>
  );
}
