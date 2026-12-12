import * as React from 'react';
import { FluentProvider } from '@fluentui/react-components';
import { SetupHostProvider } from './host';
import type { SetupHost } from './host';
import { PAGE_CLOCK, type PageClock } from './setupLogic';
import { SetupPage, bareId } from './setupPage';
import { warmDescribed } from './setupShell';
import { setLanguage } from './setupWords';

export type { SetupActionRequest, SetupHost, SetupWatch } from './host';
export type { ActionResult, PageClock } from './setupLogic';
export type { SetupWords } from './setupWords';
export { ENGLISH as ENGLISH_WORDS, WORD_KEYS } from './setupWords';
// The pieces Scheduler settings and the New scheduler panel share with the page: the bar that stays in view, a search
// list's clear button, and the focus an info text takes without scrolling the form.
export { SearchCombobox, focusQuietly, useBarInView } from './setupShell';
// Required messages after a touch: the one state and its handlers (setupLogic RevealState; setupShell revealHandlers).
export { revealHandlers } from './setupShell';
export { UNTOUCHED, revealShows, touchedField, triedPages } from './setupLogic';
export type { RevealState } from './setupLogic';

/**
 * The Data section of Scheduler settings opened: the reads the setup page's pickers are likely to make start in the
 * background and are kept for the session (describeCache.ts; Docs/operations/briefs/picker-warm-cache.md). `tables`
 * are the scheduler's resource and work tables when a saved setup or draft names them. Nothing waits for these reads.
 */
export function warmSetup(host: SetupHost, tables: { resource?: string; work?: string }): void {
    warmDescribed(() => host, bareId(host.recordId), { resource: tables.resource || '', work: tables.work || '' });
}

/**
 * Chrona Data Wrangler for one scheduler record, given its host (host.ts). It sizes to its container: it fills the width
 * it is given and is as tall as its content. `clock` is the hour format every time on the page is written in: the
 * scheduler's Time format, or the user's own Power Apps format, and the board's way to write a time (scheduler-ui
 * formatClock). The mount draws the page only with one: where no format can be read it shows that failure instead.
 */
export function DataWrangler(props: { host: SetupHost; clock: PageClock }): React.ReactElement {
    // Before the page first draws: its parts read the words and the clock when they draw.
    setLanguage(props.host.languageId, props.host.words);
    PAGE_CLOCK.now = props.clock;
    return (
        <FluentProvider theme={props.host.theme} style={{ background: 'transparent', width: '100%' }}>
            <SetupHostProvider value={props.host}>
                <SetupPage host={props.host} />
            </SetupHostProvider>
        </FluentProvider>
    );
}
