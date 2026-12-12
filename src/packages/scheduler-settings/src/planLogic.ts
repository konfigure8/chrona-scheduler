import type { PlanAllowance, PlanAnswer } from './host';
import { fill } from './settingsWords';
import type { SettingsWords } from './settingsWords';

/*
 * The section "Auto Schedule plan" (brief S18, "The planner-facing states on the Scheduler board and in Scheduler
 * settings", approved by Matt 2026-11-21): what it says for each answer of its one read, chr_ChronaAutoSchedulePlan.
 * Chrona's server counts the resources and decides the plan (Matt 2026-11-21: "all this is enforced strictly on the
 * chrona server side - not in the customer env"); this module words its answer with its own numbers and allows
 * nothing. No React: tested as it is.
 */

/**
 * The longest the section waits for its read or for Connect: one Custom API call, which itself gives each of its calls
 * to Chrona 30 seconds (the session, then the allowance route), as the board's own deadline for one server call
 * (pcf/ChronaSchedulerBoard, busyAction.ts CALL_TIMEOUT_MS). Past it the wait ends with the failure and Try again.
 */
export const PLAN_WAIT_MS = 130_000;

/** What the section's buttons offer beside its words. */
export interface PlanActions {
    readonly connect?: true;
    readonly trial?: true;
    readonly subscribe?: true;
    readonly billing?: true;
}

export interface PlanSaid {
    readonly kind: 'notConnected' | 'free' | 'overFree' | 'trial' | 'paid' | 'payment';
    /** One sentence, or two short ones. */
    readonly text: string;
    /** For a user who can't connect Chrona: who can. */
    readonly note?: string;
    readonly actions: PlanActions;
}

/** The account started its free trial and it is over: no trial and no subscription now, and the trial's end is past. */
export function trialOver(allowance: PlanAllowance, nowMs: number): boolean {
    return allowance.trialUsed && (allowance.state === 'free' || allowance.state === 'over_free') && allowance.trialEndsAt !== undefined && Date.parse(allowance.trialEndsAt) <= nowMs;
}

/** The resources' name in the section's sentences: the setup's resource table as the board says it (`table` inside a sentence, `Table` to start one). */
export interface PlanTable {
    readonly table: string;
    readonly Table: string;
}

/**
 * How the section names the resources: the active setup's resource table, by its plural name, as the board's sentences
 * write it (pcf/ChronaSchedulerBoard boardStrings.ts tableInSentence: German keeps its capital, the other languages
 * write it in lower case). With no active setup to name it, the plain word for resources (`planResources`): the count
 * is the account's, across every scheduler.
 */
export function planTableOf(name: string | undefined, languageId: number, locale: string, words: SettingsWords): PlanTable {
    const named = name !== undefined && name.trim() !== '' ? name.trim() : undefined;
    if (named) return { Table: named, table: languageId === 1031 ? named : named.toLocaleLowerCase(locale) };
    const plain = words.planResources;
    return { Table: plain.charAt(0).toLocaleUpperCase(locale) + plain.slice(1), table: plain };
}

/**
 * The section's words for its read. `sayDate` writes an instant's day as the board does ("Sat 5 Dec"); a trial whose
 * end it can't write is said as an answer that can't be read (undefined), never without its date. `format` writes a
 * number in the user's locale; `table` names the resources.
 */
export function planSaid(answer: PlanAnswer, nowMs: number, words: SettingsWords, sayDate: (instant: string) => string | undefined, format: (value: number) => string, table: PlanTable): PlanSaid | undefined {
    if (answer.kind === 'refused') {
        return answer.payment ? { actions: { billing: true }, kind: 'payment', text: words.planPayment } : undefined;
    }
    if (!answer.connected) {
        return answer.canConnect ? { actions: { connect: true }, kind: 'notConnected', text: words.planNotConnected } : { actions: {}, kind: 'notConnected', note: words.planAskAdmin, text: words.planNotConnected };
    }
    const allowance = answer.allowance;
    if (!allowance) return undefined;
    const ended = trialOver(allowance, nowMs);
    const after = (text: string): string => (ended ? words.planTrialEnded + ' ' + text : text);
    const values = { Table: table.Table, count: format(allowance.resourcesThisMonth), free: format(allowance.free), table: table.table };
    switch (allowance.state) {
        case 'free':
            return { actions: ended ? { subscribe: true } : { billing: true }, kind: 'free', text: after(fill(words.planFree, values)) };
        case 'over_free':
            // A trial once used is not offered again: the sentence then asks for a subscription alone, as its button does.
            return allowance.trialUsed
                ? { actions: { subscribe: true }, kind: 'overFree', text: after(fill(words.planOverFreeUsed, values)) }
                : { actions: { subscribe: true, trial: true }, kind: 'overFree', text: after(fill(words.planOverFree, values)) };
        case 'trial': {
            const date = allowance.trialEndsAt === undefined ? undefined : sayDate(allowance.trialEndsAt);
            return date === undefined ? undefined : { actions: { subscribe: true }, kind: 'trial', text: fill(words.planTrial, { date, table: table.table }) };
        }
        case 'paid':
            return { actions: { billing: true }, kind: 'paid', text: fill(words.planPaid, values) };
    }
}
