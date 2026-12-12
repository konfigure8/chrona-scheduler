import * as React from 'react';
import type { Theme } from '@fluentui/react-components';
import type { ActionResult } from './setupLogic';
import type { SetupWords } from './setupWords';

// The host seam: everything the setup page takes from where it is mounted. The PCF control
// (pcf/ChronaSchedulerSettings) builds it from its context; the bench builds it through that control.

/** One unbound Custom API call: the action's name and its parameters (`CalendarId`, `RequestJson`). */
export interface SetupActionRequest {
    readonly name: string;
    readonly parameters: Record<string, unknown>;
}

export interface SetupHost {
    /** The scheduler's record id, with or without braces. Empty or undefined on a record that is not saved yet: the page then says to save it first. */
    readonly recordId: string | undefined;
    /** The user's Dataverse language id (context.userSettings.languageId), for dates and a noun's case. */
    readonly languageId: number;
    /**
     * The page's words in the user's language: a text for every key. The control reads them from its resx
     * (context.resources.getString) and refuses to start when one is missing; the page holds no other language to show instead.
     */
    readonly words: SetupWords;
    /** The host's Fluent theme (context.fluentDesignLanguage.tokenTheme). */
    readonly theme: Theme;
    /**
     * Calls one of the four setup actions. A successful call answers `ok` true with the action's outputs (`ResultJson`).
     * A refused or failed call answers `ok` false with `error.code` and `error.message`; a refusal's message is the
     * action's fault as JSON. The page shows every failure where it happened.
     */
    readonly executeAction: (request: SetupActionRequest) => Promise<ActionResult>;
    /** Opens a page over the form (Xrm.Navigation.navigateTo), for Open record. Undefined where the host has none: the page then logs that the record was not opened. */
    readonly navigateTo?: (input: Record<string, unknown>, options?: Record<string, unknown>) => unknown;
    /**
     * Told whenever the page's unsaved changes or its running save, discard or activation change: a host that can close
     * the page (Scheduler settings in the board's dialog) asks before it drops unsaved changes and does not close while
     * one runs. A host with nothing to close leaves it out.
     */
    readonly watch?: (state: SetupWatch) => void;
}

/** What the page tells its host: the draft on the page differs from what is saved, and a save, discard or activation runs. */
export interface SetupWatch {
    readonly unsaved: boolean;
    readonly busy: boolean;
}

const SetupHostContext = React.createContext<SetupHost | null>(null);
export const SetupHostProvider = SetupHostContext.Provider;

/** The host of the page a part is drawn in. */
export function useSetupHost(): SetupHost {
    const host = React.useContext(SetupHostContext);
    if (!host) throw new Error('The setup page was drawn outside DataWrangler: it has no host.');
    return host;
}
