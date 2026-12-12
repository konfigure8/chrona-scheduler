import * as React from "react";
import { ErrorCircle16Regular } from "@fluentui/react-icons";

import { colorSchemeOf, themeToCssVariables, type SchedulerTheme } from "./theme";

/**
 * The board's failure in the board's place, when a value every part of the board needs could not be read: the
 * hour format (resolveHourFormat), whose absence would have every time on the board written in a format nobody picked
 * (AGENTS.md 0.1). The board's danger notice, as a read that failed shows above the grid, with what failed and what to
 * do, and a Scheduler settings button when the viewer can open them. No grid, no times.
 */
export function BoardFailure(props: {
  readonly locale?: string;
  /** Opens the scheduler's settings; absent when the viewer cannot change them. */
  readonly onOpenSettings?: () => void;
  /** The Scheduler settings button's text. */
  readonly settingsLabel: string;
  /** What failed and what to do, in one or two plain sentences. */
  readonly text: string;
  readonly theme?: Partial<SchedulerTheme>;
}): JSX.Element {
  const { theme } = props;
  return (
    <div
      className="chrona-sched chrona-sched__board-failure"
      data-testid="board-failure"
      lang={props.locale}
      style={theme ? { ...themeToCssVariables(theme), colorScheme: colorSchemeOf(theme.background) } : undefined}
    >
      <div className="chrona-sched__horizon-notice chrona-sched__horizon-notice--error" data-level="error" role="alert">
        <span className="chrona-sched__read-notice-text">
          <ErrorCircle16Regular aria-hidden="true" className="chrona-sched__data-notice-icon" />
          <span>{props.text}</span>
        </span>
        {props.onOpenSettings ? (
          <span className="chrona-sched__resume-actions">
            <button
              className="chrona-sched__toolbar-button chrona-sched__entitlement-action"
              data-testid="board-failure-settings"
              onClick={props.onOpenSettings}
              type="button"
            >
              {props.settingsLabel}
            </button>
          </span>
        ) : null}
      </div>
    </div>
  );
}
