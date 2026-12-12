import type { Theme } from '@fluentui/react-components';
import type { SetupHost } from '@chrona/data-wrangler';
import type { SettingsWords } from './settingsWords';
import type { FrameState } from './settingsLogic';

// The host seam: everything Scheduler settings takes from where it is mounted. The PCF control
// (pcf/ChronaSchedulerSettings) builds it from its context; the bench builds it through that control.

/** A time zone the list offers. */
export interface ZoneChoice {
    /** The tz database name that is saved, such as Europe/Berlin. */
    readonly id: string;
    /** One line: (UTC+01:00) Berlin, Germany. */
    readonly label: string;
    /** What typing matches, in lower case without accents. */
    readonly search: string;
}

/** The time zone list: the names Chrona accepts, and the ones the list offers, in the list's order. */
export interface ZoneList {
    readonly names: readonly string[];
    readonly choices: readonly ZoneChoice[];
}

export interface SettingsHost {
    /** The scheduler's record id, with or without braces. Undefined on a record that is not saved yet: the surface then shows the create state (`create`). */
    readonly recordId: string | undefined;
    readonly languageId: number;
    /** The user's locale for dates, as a BCP 47 tag. */
    readonly locale: string;
    /** The surface's words in the user's language: a text for every key. */
    readonly words: SettingsWords;
    /** The host's Fluent theme (context.fluentDesignLanguage.tokenTheme). */
    readonly theme: Theme;
    /** Chrona Data Wrangler's own host: its words, the calls of the setup actions and Open record. The Data section's reads go through its calls too. */
    readonly setup: SetupHost;
    /**
     * One read of the scheduler's row: the named columns as Dataverse answers them. It rejects when the row can't be
     * read; the surface then shows the failure and offers Try again.
     */
    readonly readRow: (columns: readonly string[]) => Promise<Record<string, unknown>>;
    /**
     * One update of the scheduler's row with the changed columns only. It rejects with Dataverse's own sentence when
     * the save is refused or fails; the surface shows it and keeps the edits.
     */
    readonly saveRow: (changes: Record<string, unknown>) => Promise<void>;
    /**
     * The time zone list, with `current` (the stored zone) kept in it when the list would not offer it. It throws when
     * the list can't be read: the picker then shows that failure and offers no zone.
     */
    readonly zones: (current: string) => ZoneList;
    /**
     * One zone's line as the list would write it, such as (UTC+01:00) Berlin, Germany, made without the list: what
     * shows for the stored zone when the list can't be read. It throws for a zone Chrona does not know, and when the
     * line can't be made: the surface then shows the zone as it is stored.
     */
    readonly zoneLabel: (zone: string) => string;
    /**
     * The page's hour format for a Time format value (chr_timeformat; null when empty, each user's format): the board's
     * own resolver (scheduler-ui resolveHourFormat) with the user's Power Apps pattern. When the user's pattern can't be
     * read, or the value is a code Chrona does not know, the host answers 24-hour and logs the cause: the fallback Matt
     * ruled for this case (2026-12-11, "24-hour, keep working"; AGENTS.md 0.1). The Time format field still says a code
     * is unknown (settingsLogic problemsOf).
     */
    readonly hourFormat: (timeFormat: number | null) => '12' | '24';
    /** A time of day in an hour format, as the board writes it (scheduler-ui formatClock): "8:30am", "08:30". */
    readonly clock: (hours: number, minutes: number, format: '12' | '24') => string;
    /** The moment "now" is, for the planning window's dates; the real clock when absent. */
    readonly now?: () => Date;
    /** The section "Auto Schedule plan": its read, Connect, and Plan and billing (brief S18). */
    readonly plan: PlanHost;
    /** The create of a new scheduler, on a record that is not saved yet. */
    readonly create: CreateActions;
}

/**
 * The board's dialog, when the surface is its content: the surface fills it (the heading and the bar fixed, the
 * section's content scrolling between them) and tells it what its X and Escape must know.
 */
export interface SettingsFrame {
    /** Told whenever what closing would drop, or a running save or activation, changes (settingsLogic closeOf). */
    readonly onState: (state: FrameState) => void;
}

/** What a create answered: the new row's id, or Dataverse's refusal with its own sentence. */
export type CreateAnswer =
    | { readonly ok: true; readonly id: string }
    | { readonly ok: false; readonly denied: boolean; readonly reason: string };

/** The host's side of a new scheduler: may the user create one, the one create, and the new record opened on its board. */
export interface CreateActions {
    /**
     * Whether the user's security roles let them create a scheduler (context.utils.hasEntityPrivilege, Create). The
     * server still checks: a refused create shows its own sentence.
     */
    readonly canCreate: () => boolean;
    /**
     * One create of the scheduler's row with every column given. It resolves with the new row's id, or with the
     * refusal (`denied` when Dataverse refused it for a missing privilege); it rejects only when nothing answered.
     */
    readonly createRow: (row: Record<string, unknown>) => Promise<CreateAnswer>;
    /** Opens the new record on its board (the main form), in place of the unsaved form. It rejects when the app can't. */
    readonly openRecord: (id: string) => Promise<void>;
}

/** Everything the create state takes from where it is mounted: Scheduler settings' words and lists, and the create's actions. */
export interface CreateHost extends CreateActions {
    readonly words: SettingsWords;
    readonly theme: Theme;
    /** The user's locale, as a BCP 47 tag. */
    readonly locale: string;
    readonly zones: SettingsHost['zones'];
    /** The accessible name of a search box's clear button (the setup page's word, in the user's language). */
    readonly clearSearch: string;
    readonly hourFormat: SettingsHost['hourFormat'];
    readonly clock: SettingsHost['clock'];
    /** The moment "now" is, for the planning window's dates; the real clock when absent. */
    readonly now?: SettingsHost['now'];
}

/** Where the account stands on Chrona Scheduler's Auto Schedule, as Chrona's allowance route answered it. */
export interface PlanAllowance {
    readonly state: 'free' | 'over_free' | 'trial' | 'paid';
    readonly resourcesThisMonth: number;
    readonly resourcesWithRequest: number;
    readonly free: number;
    readonly trialEndsAt?: string;
    readonly trialUsed: boolean;
    readonly portalUrl: string;
}

/** The plan's read as the section words it: the plan, or Chrona's refusal (a payment that didn't go through, or another). */
export type PlanAnswer =
    | { readonly kind: 'plan'; readonly connected: boolean; readonly canConnect: boolean; readonly allowance?: PlanAllowance }
    | { readonly kind: 'refused'; readonly payment: boolean; readonly message: string };

export interface PlanHost {
    /**
     * One read of the plan (chr_ChronaAutoSchedulePlan), read strictly: it resolves with the plan or with Chrona's
     * refusal, and rejects with the cause when the call gave no answer or one that is not its shape.
     */
    readonly read: () => Promise<PlanAnswer>;
    /** Connect, as the Scheduler control's explainer connects (chr_ChronaConnect). It rejects with the action's own sentence. */
    readonly connect: () => Promise<void>;
    /** Plan and billing's two addresses at a portal address, for this environment; undefined for an address that is none. */
    readonly links: (portalUrl: string) => { readonly billing: string; readonly trial: string } | undefined;
    /** The Chrona Portal's address as the environment holds it, where no answer of Chrona's carried one; it rejects with the cause. */
    readonly portalUrl: () => Promise<string>;
    /** Opens an address in a new tab; it throws where the host can't. */
    readonly openUrl: (url: string) => void;
}
