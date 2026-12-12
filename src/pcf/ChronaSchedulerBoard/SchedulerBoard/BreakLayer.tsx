import * as React from "react";
import { makeStyles, mergeClasses, shorthands, tokens, Tooltip } from "@fluentui/react-components";
import { ArrowStepOver16Regular, DrinkCoffee16Regular, Warning12Filled } from "@fluentui/react-icons";
import type { RowUnderlayInput } from "@chrona/scheduler-ui";

import { breakLook, momentOf, type RowBreak } from "./boardBreaks";
import { TRAVEL_ON_TOP_Z } from "./boardTravel";

/*
 * A row's breaks on the Timeline (Chrona Data Wrangler, brief S21, section 4, part S21.4): one quiet mark a break, in the
 * row's underlay behind its bars, apart from work and from travel. It is no card: it takes no drop, no selection and no
 * menu. A slim pill in the neutral subtle fill with a hairline border at the break's moment, the cup glyph where it is
 * 24 px or wider, a 2 px tick below 6 px and no mark under a pixel (Month). A floating break adds a hairline bracket at
 * the row's foot from its earliest start to its latest end, so the room to move reads at a glance; a day whose work
 * leaves it no room draws the bracket alone, in the warning tone with the warning glyph. While work is dragged on the
 * row, the break is placed again with the work in place and slides to its new moment (150 ms; none under reduced
 * motion). A fixed break skipped because work held at its actual times ran into it (in review) is no pill: the break
 * was not taken, and the work and its trip fill its time. It is a dotted line along the row's top across the break's
 * times, in the gap above the bars, with the step-over glyph just after its end: quiet, in the neutral tone and never
 * the warning's, as no rule is broken. Fluent tokens only, from the platform library.
 */

const useStyles = makeStyles({
  layer: { position: "absolute", inset: "0", pointerEvents: "none" },
  pill: {
    position: "absolute",
    boxSizing: "border-box",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    pointerEvents: "auto",
    borderRadius: tokens.borderRadiusCircular,
    ...shorthands.border("1px", "solid", tokens.colorNeutralStroke2),
    backgroundColor: tokens.colorNeutralBackground3,
    color: tokens.colorNeutralForeground3,
    transitionProperty: "left, width",
    transitionDuration: tokens.durationFast,
    transitionTimingFunction: tokens.curveEasyEase,
    "@media (prefers-reduced-motion: reduce)": { transitionProperty: "none" },
  },
  // The plan's own break in review: the proposal's dashed ring, as a proposed card has it.
  proposed: { ...shorthands.borderStyle("dashed"), ...shorthands.borderColor(tokens.colorBrandStroke1) },
  // The plan's break that ends after its latest end: the warning tone, as held work fills its window.
  // Its glyph at the pill's right end: a trip leaving at the pill's start never covers it.
  late: { ...shorthands.borderColor(tokens.colorStatusWarningBorderActive), color: tokens.colorStatusWarningForeground1, justifyContent: "flex-end", paddingRight: tokens.spacingHorizontalXS },
  tick: { ...shorthands.borderWidth("0"), borderRadius: tokens.borderRadiusSmall, backgroundColor: tokens.colorNeutralStroke1 },
  // A skipped break: a dotted line along the row's top, in the gap above the bars, its glyph just after its end.
  skipped: {
    position: "absolute",
    zIndex: TRAVEL_ON_TOP_Z,
    boxSizing: "border-box",
    height: "2px",
    pointerEvents: "auto",
    ...shorthands.borderTop("2px", "dotted", tokens.colorNeutralForeground3),
    // A hover target taller than the line: 12 px from the line down, none of it drawn.
    "::before": { content: '""', position: "absolute", left: "0", right: "0", top: "-2px", height: "12px" },
  },
  skippedMark: {
    position: "absolute",
    top: "-3px",
    left: "calc(100% + 2px)",
    display: "flex",
    color: tokens.colorNeutralForeground3,
    "& svg": { width: "12px", height: "12px" },
  },
  bracket: {
    position: "absolute",
    boxSizing: "border-box",
    height: "4px",
    pointerEvents: "auto",
    ...shorthands.borderWidth("0", "1px", "1px", "1px"),
    ...shorthands.borderStyle("solid"),
    ...shorthands.borderColor(tokens.colorNeutralStroke1),
    // A hover target taller than the hairline: 12 px, all of it above the line, none of it drawn.
    "::before": { content: '""', position: "absolute", left: "0", right: "0", bottom: "0", height: "12px" },
  },
  // No room: over the bars (as a trip that does not fit is drawn), so the warning shows where work fills the window.
  noRoom: { zIndex: TRAVEL_ON_TOP_Z, ...shorthands.borderColor(tokens.colorStatusWarningBorderActive) },
  noRoomMark: {
    position: "absolute",
    top: "-6px",
    left: "-6px",
    display: "flex",
    borderRadius: tokens.borderRadiusCircular,
    backgroundColor: tokens.colorNeutralBackground1,
    color: tokens.colorStatusWarningForeground1,
  },
  legendStrip: { display: "inline-block", width: "12px", height: "4px", borderRadius: tokens.borderRadiusSmall, backgroundColor: tokens.colorNeutralForeground3 },
  // The skipped break's legend: its dotted line with the glyph after it, as the Timeline draws it.
  legendSkipped: {
    display: "inline-flex",
    alignItems: "center",
    columnGap: "2px",
    color: tokens.colorNeutralForeground3,
    "& svg": { width: "12px", height: "12px" },
  },
  legendSkippedLine: { display: "inline-block", width: "10px", ...shorthands.borderTop("2px", "dotted", tokens.colorNeutralForeground3) },
  legendSkippedStrip: { backgroundColor: "transparent", backgroundImage: `repeating-linear-gradient(90deg, ${tokens.colorNeutralForeground3} 0 2px, transparent 2px 4px)`, width: "14px" },
  legend: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    boxSizing: "border-box",
    width: "24px",
    height: "16px",
    borderRadius: tokens.borderRadiusCircular,
    ...shorthands.border("1px", "solid", tokens.colorNeutralStroke2),
    backgroundColor: tokens.colorNeutralBackground3,
    color: tokens.colorNeutralForeground3,
    "& svg": { width: "12px", height: "12px" },
  },
});

/** How the layer words a break: its hover lines, and the clock of the board. */
export interface BreakSay {
  readonly tip: (one: RowBreak) => string;
  /** An instant on the board's clock (the scheduler's time zone), as the timeline's bars are drawn. */
  readonly toBoard: (instant: number) => Date;
}

/** The pill's height and the bracket's width that is still worth drawing, in px. */
const PILL_PX = 16;
const BRACKET_MIN_PX = 8;

/** A row's breaks behind its bars: each at its moment, a floating break with its window's bracket. */
export function BreakLayer(props: { readonly input: RowUnderlayInput; readonly breaks: readonly RowBreak[]; readonly say: BreakSay }): JSX.Element | null {
  const { breaks, input, say } = props;
  const styles = useStyles();
  if (breaks.length === 0) {
    return null;
  }
  const px = (instant: number): number => input.offset(say.toBoard(instant));
  const width = input.offset(input.window.end);
  const middle = input.laneHeight / 2;
  return (
    <div aria-hidden="true" className={styles.layer} data-hover-own="" data-row={input.resource.id} data-testid="scheduler-board-breaks">
      {breaks.map((one) => {
        const at = momentOf(one);
        const key = one.kind === "fixed" ? `fixed-${one.start}` : `floating-${one.window.start}`;
        const tip = <TipLines text={say.tip(one)} />;
        if (one.kind === "fixed" && one.skipped !== undefined) {
          const left = px(one.start);
          const right = px(one.end);
          // A line narrower than a dot or two is drawn 2 px wide, so the mark and its glyph never vanish.
          return right > 0 && left < width ? (
            <Tooltip content={tip} key={key} positioning="below" relationship="description" withArrow>
              <span
                className={styles.skipped}
                data-end={one.end}
                data-kind="fixed"
                data-start={one.start}
                data-testid="scheduler-board-break-skipped"
                data-work={one.skipped}
                style={{ left, top: 2, width: Math.max(2, right - left) }}
              >
                <span className={styles.skippedMark}>
                  <ArrowStepOver16Regular />
                </span>
              </span>
            </Tooltip>
          ) : null;
        }
        const from = at ? px(at.start) : 0;
        const to = at ? px(at.end) : 0;
        const look = at ? breakLook(to - from) : "none";
        const shown = at && look !== "none" && to > 0 && from < width;
        const bracket = one.kind === "floating" ? { left: px(one.window.start), right: px(one.window.end) } : undefined;
        const bracketShown = bracket && bracket.right - bracket.left >= BRACKET_MIN_PX && bracket.right > 0 && bracket.left < width;
        const noRoom = one.kind === "floating" && one.moment === undefined;
        const common = {
          "data-kind": one.kind,
          "data-late": one.kind === "floating" && one.late ? "" : undefined,
          "data-planned": one.kind === "floating" && one.planned ? "" : undefined,
        };
        return (
          <React.Fragment key={key}>
            {shown ? (
              <Tooltip content={tip} positioning="above" relationship="description" withArrow>
                <span
                  {...common}
                  className={mergeClasses(styles.pill, look === "tick" && styles.tick, one.kind === "floating" && one.planned && styles.proposed, one.kind === "floating" && one.late && styles.late)}
                  data-end={at.end}
                  data-look={look}
                  data-start={at.start}
                  data-testid="scheduler-board-break"
                  style={look === "tick" ? { height: PILL_PX, left: (from + to) / 2 - 1, top: middle - PILL_PX / 2, width: 2 } : { height: PILL_PX, left: from, top: middle - PILL_PX / 2, width: to - from }}
                >
                  {/* A late break says so by its glyph, not by its colour alone (WCAG 1.4.1). */}
                  {look === "glyph" ? one.kind === "floating" && one.late ? <Warning12Filled /> : <DrinkCoffee16Regular /> : null}
                </span>
              </Tooltip>
            ) : null}
            {bracketShown && bracket ? (
              <Tooltip content={tip} positioning="below" relationship="description" withArrow>
                <span
                  {...common}
                  className={mergeClasses(styles.bracket, noRoom && styles.noRoom)}
                  data-end={one.kind === "floating" ? one.window.end : undefined}
                  data-no-room={noRoom ? "" : undefined}
                  data-start={one.kind === "floating" ? one.window.start : undefined}
                  data-testid="scheduler-board-break-window"
                  style={{ left: bracket.left, top: input.rowHeight - 5, width: bracket.right - bracket.left }}
                >
                  {noRoom ? (
                    <span className={styles.noRoomMark} data-testid="scheduler-board-break-no-room">
                      <Warning12Filled />
                    </span>
                  ) : null}
                </span>
              </Tooltip>
            ) : null}
          </React.Fragment>
        );
      })}
    </div>
  );
}

/** The legend's glyph of a break: the pill with the cup, as the board draws it; `skipped`, the skipped break's outline with the step-over glyph. */
export function BreakGlyph(props: { readonly strip?: boolean; readonly skipped?: boolean }): JSX.Element {
  const styles = useStyles();
  // The Roster grid draws a break as a strip at the day cell's foot: its legend shows that strip.
  if (props.strip === true) {
    // A skipped break's strip is dotted, as the day cell draws it.
    return <span className={mergeClasses(styles.legendStrip, props.skipped === true && styles.legendSkippedStrip)} />;
  }
  return props.skipped === true ? (
    <span className={styles.legendSkipped}>
      <span className={styles.legendSkippedLine} />
      <ArrowStepOver16Regular />
    </span>
  ) : (
    <span className={styles.legend}>
      <DrinkCoffee16Regular />
    </span>
  );
}

/** A tooltip's lines, one a row. */
function TipLines(props: { readonly text: string }): JSX.Element {
  return (
    <span data-testid="scheduler-board-break-tip">
      {props.text.split("\n").map((line, index) => (
        <span key={index} style={{ display: "block" }}>
          {line}
        </span>
      ))}
    </span>
  );
}
