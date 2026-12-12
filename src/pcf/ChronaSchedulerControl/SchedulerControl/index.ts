import * as React from "react";

import { FluentProvider, type Theme, webLightTheme } from "@fluentui/react-components";

import type { IInputs, IOutputs } from "./generated/ManifestTypes";
import { Notice } from "./Notice";
import { NOTICE_KEYS } from "./noticeKeys";

/**
 * Chrona Scheduler's view control of version 0.1, kept as a notice
 * (ControlManifest.Input.xml says why). It shows that the board moved
 * and reads nothing: not the view's rows, not its saved configuration,
 * not Dataverse.
 */
export class SchedulerControl implements ComponentFramework.ReactControl<IInputs, IOutputs> {
  public init(): void {
    // Nothing to set up.
  }

  public updateView(context: ComponentFramework.Context<IInputs>): React.ReactElement {
    // The host's own Fluent theme; Fluent's web light theme where the host
    // hands none (modern theming off, or the test harness).
    const theme = (context.fluentDesignLanguage?.tokenTheme as Theme | undefined) ?? webLightTheme;
    const word = (key: string): string => context.resources.getString(key);
    return React.createElement(
      FluentProvider,
      { theme },
      React.createElement(Notice, {
        words: {
          body: word(NOTICE_KEYS.body),
          remove: word(NOTICE_KEYS.remove),
          rows: word(NOTICE_KEYS.rows),
          title: word(NOTICE_KEYS.title),
        },
      }),
    );
  }

  public getOutputs(): IOutputs {
    return {};
  }

  public destroy(): void {
    // The platform unmounts a virtual control's React tree.
  }
}
