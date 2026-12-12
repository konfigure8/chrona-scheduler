import * as React from "react";

import { type Theme, webLightTheme } from "@fluentui/react-components";
import { createPreferenceStore, localeForLanguage, weekStartFrom } from "@chrona/scheduler-ui";

import { actionCaller, clientUrlOf, formRefresherOf, navigateOf, recordIdOf, savingWithFormRefresh } from "../../ChronaSchedulerSettings/SchedulerSettings/formHost";
import { environmentHostOf, portalUrlReader } from "../../ChronaSchedulerSettings/SchedulerSettings/planHost";
import { SETTINGS_PREFIX, clockOf, createActionsOf, dateLocaleFor, hourFormatOf, planHostOf, rowReader, rowSaver, setupWordsFor, wordsFor, zoneLabel, zoneList } from "../../ChronaSchedulerSettings/SchedulerSettings/settingsHost";
import { CreateScheduler } from "../../../packages/scheduler-settings/src/CreateScheduler";
import type { SettingsHost } from "../../../packages/scheduler-settings/src/host";
import { ENGLISH as SETTINGS_ENGLISH, type SettingsWords, WORD_KEYS as SETTINGS_KEYS } from "../../../packages/scheduler-settings/src/settingsWords";
import { withDeadline } from "./busyAction";
import { BoardApp, type BoardHost, type BoardKept, newBoardKept } from "./BoardApp";
import { type ViewStore, viewFrom } from "./boardLayout";
import { boardWordsFor, surfaceStringsFor } from "./boardStrings";
import type { IInputs, IOutputs } from "./generated/ManifestTypes";

/** Chrona Data Wrangler's host and words, as Scheduler settings' host names them. */
type SetupHost = SettingsHost["setup"];
type SetupWords = SetupHost["words"];

/**
 * The scheduling board on a scheduler's record (chr_chronaschedulercalendar): the board of @chrona/scheduler-ui, fed
 * by chr_AdapterRead alone, on the first tab of the scheduler's form. The control is bound to the scheduler's name
 * because a code component on a form needs a column; it never writes it, so it never asks the platform to collect an
 * output and the form stays clean. In a mode that plans it starts and follows an Auto Schedule run (useBoardRun.ts),
 * which writes no record, and saves the plan the planner reviewed through chr_AdapterPrepareApply and chr_AdapterApply
 * (useBoardProposal.ts). In every mode a planner's change by hand (a drag, Reassign, Unschedule, a pin) is saved by
 * one call to chr_AdapterApply (useBoardManual.ts).
 *
 * Everything the board keeps while the form is open (the dates shown, the widths) is held here, outside the React
 * tree, which the platform may mount anew. The planner's view (the layout, the two widths, the time scale and the
 * zoom) is also kept for the next visit.
 * A load is three calls of chr_AdapterRead, started together, and no other request: the scheduler's time zone and the
 * two tables' own names come with the answers.
 *
 * On a record that is not saved yet the control hands its place to Scheduler settings' create state
 * (packages/scheduler-settings, CreateScheduler): the name, the time zone and every starting setting in one create,
 * then the new record opens on this tab with its board. Its words are Scheduler settings' own, merged into this
 * control's resx as SS_<key> (scripts/prepare.mjs).
 *
 * The gear opens Scheduler settings, with Chrona Data Wrangler inside it, as the board's own dialog (Matt 2026-11-25:
 * "ruled: Settings open inside the board"): the control gives them their host here, from this form's own context, as
 * the settings control did on its own form. Their words are in this control's resx as SS_<key> and DW_<key>.
 */
export class SchedulerBoard
  implements ComponentFramework.ReactControl<IInputs, IOutputs>
{
  private readonly kept: BoardKept = newBoardKept();
  private context: ComponentFramework.Context<IInputs> | undefined;
  private words: BoardHost["words"] | undefined;
  private surfaceStrings: BoardHost["surfaceStrings"] | undefined;
  // One identity each for the form's lifetime, so the board's effects run for a change and not for every update.
  // Every server call ends its wait at its timeout (busyAction.ts): no wait of the board is endless.
  private readonly call = withDeadline(actionCaller(() => clientUrlOf(this.context)));
  // The Chrona Portal's address as the environment holds it: read only where Plan and billing needs it and no answer of
  // Chrona's carried it (BoardApp, the plan's buttons); each read ends at its timeout.
  private readonly readPortalUrl = portalUrlReader(() => clientUrlOf(this.context));
  // The planner's view, kept for the user and the scheduler as the scheduler control keeps a user's choices for a
  // view: the board package's preference store, under the same key form with the scheduler's id in the view's place.
  // What it holds is read once for a scheduler, before the board first draws.
  private viewStore: { readonly key: string; readonly store: ViewStore } | undefined;
  private viewStoreFor(userId: string, recordId: string | undefined): ViewStore {
    const key = `chrona-sched:v1:${userId}:${recordId ?? ""}`;
    if (this.viewStore?.key !== key) {
      const store: ViewStore = createPreferenceStore(key);
      this.viewStore = { key, store };
      Object.assign(this.kept, viewFrom(store.load()));
    }
    return this.viewStore.store;
  }
  private readonly navigate = (): ReturnType<typeof navigateOf> => navigateOf(globalThis);
  // Scheduler settings' words: the create state's, for a record that is not saved yet, and the board's Start setup.
  private createWords: SettingsWords | undefined;
  /** The setup page's words: Chrona Data Wrangler's inside the settings dialog, and the clear button of the New scheduler panel's time zone search. */
  private setupWords: SetupWords | undefined;
  // Scheduler settings' host, one identity each for the form's lifetime: one read and one update of the scheduler's
  // row through the control's own Web API, the setup actions' calls, the time zone list and the Auto Schedule plan.
  private readonly executeAction: SetupHost["executeAction"] = actionCaller(() => clientUrlOf(this.context));
  private readonly readRow = rowReader(() => this.context?.webAPI, () => recordIdOf(this.context));
  // A saved rename shows in the form's header at once: the form's data is read again.
  private readonly saveRow = savingWithFormRefresh(rowSaver(() => this.context?.webAPI, () => recordIdOf(this.context)), () => formRefresherOf(globalThis), ["chr_name"]);
  private readonly zones = (current: string): ReturnType<SettingsHost["zones"]> => zoneList(this.context?.userSettings.languageId ?? 1033, current);
  private readonly zoneLabel = (zone: string): string => zoneLabel(this.context?.userSettings.languageId ?? 1033, zone);
  private readonly create = createActionsOf(() => this.context?.webAPI, () => this.context?.utils, () => navigateOf(globalThis));
  private readonly hourFormat = hourFormatOf(() => this.context?.userSettings.dateFormattingInfo);
  // The platform's own way to open an address: a new tab in a browser, the device's browser in the mobile app. A host
  // with none fails the click, which the board says.
  private readonly openUrl = (url: string): void => {
    const navigation = this.context?.navigation as Partial<ComponentFramework.Navigation> | undefined;
    if (typeof navigation?.openUrl !== "function") {
      throw new Error("The host has no navigation.openUrl.");
    }
    navigation.openUrl(url);
  };
  private readonly plan = planHostOf(
    actionCaller(() => clientUrlOf(this.context)),
    () => recordIdOf(this.context),
    () => clientUrlOf(this.context),
    this.openUrl,
  );
  // One host object for a theme, a language and a record: the settings' effects run for a change, not for every update.
  private settingsHost: { readonly theme: Theme; readonly languageId: number; readonly recordId: string | undefined; readonly host: SettingsHost } | undefined;
  private settingsFor(theme: Theme, languageId: number, recordId: string | undefined, words: SettingsWords, setupWords: SetupWords): SettingsHost {
    const held = this.settingsHost;
    if (held && held.theme === theme && held.languageId === languageId && held.recordId === recordId) {
      return held.host;
    }
    const host: SettingsHost = {
      clock: clockOf,
      create: this.create,
      hourFormat: this.hourFormat,
      languageId,
      locale: dateLocaleFor(languageId),
      plan: this.plan,
      readRow: this.readRow,
      recordId,
      saveRow: this.saveRow,
      setup: { executeAction: this.executeAction, languageId, navigateTo: navigateOf(globalThis), recordId, theme, words: setupWords },
      theme,
      words,
      zoneLabel: this.zoneLabel,
      zones: this.zones,
    };
    this.settingsHost = { host, languageId, recordId, theme };
    return host;
  }
  public init(
    context: ComponentFramework.Context<IInputs>,
    _notifyOutputChanged: () => void,
    _state: ComponentFramework.Dictionary,
  ): void {
    this.context = context;
    // The width follows the form's column; the height the control works out itself (boardSize.ts).
    context.mode.trackContainerResize(true);
  }

  public updateView(
    context: ComponentFramework.Context<IInputs>,
  ): React.ReactElement {
    this.context = context;
    const languageId = context.userSettings.languageId;
    if (!recordIdOf(context)) {
      // A shipped language's resx that lacks a text throws here, as the board's own words do.
      this.createWords ??= wordsFor<SettingsWords>(context, languageId, SETTINGS_KEYS, SETTINGS_ENGLISH, SETTINGS_PREFIX);
      this.setupWords ??= setupWordsFor(context, languageId);
      return React.createElement(CreateScheduler, {
        host: {
          ...this.create,
          clearSearch: this.setupWords.clearSearch,
          clock: clockOf,
          hourFormat: this.hourFormat,
          locale: dateLocaleFor(languageId),
          theme: (context.fluentDesignLanguage?.tokenTheme as Theme | undefined) ?? webLightTheme,
          words: this.createWords,
          zones: (current: string) => zoneList(languageId, current),
        },
      });
    }
    // Read once: the user's language does not change while the form is open. A shipped language's resx that lacks a
    // text throws here.
    this.words ??= boardWordsFor(context, languageId);
    this.surfaceStrings ??= surfaceStringsFor(context, languageId);
    // Scheduler settings' words: "Start setup" on a scheduler with no setup is theirs, one string in one home. The
    // settings dialog reads them and the setup page's.
    this.createWords ??= wordsFor<SettingsWords>(context, languageId, SETTINGS_KEYS, SETTINGS_ENGLISH, SETTINGS_PREFIX);
    this.setupWords ??= setupWordsFor(context, languageId);
    const settingsTheme = (context.fluentDesignLanguage?.tokenTheme as Theme | undefined) ?? webLightTheme;
    const dates = context.userSettings.dateFormattingInfo as Partial<ComponentFramework.UserSettingApi.DateFormattingInfo> | undefined;
    const host: BoardHost = {
      allocatedHeight: context.mode.allocatedHeight,
      call: this.call,
      // The user's Power Apps formats: the board's hour format follows their short time pattern unless the scheduler's
      // Time format picks one for everyone (BoardApp, resolveHourFormat).
      dateFormattingInfo: dates,
      environmentHost: environmentHostOf(clientUrlOf(context)),
      kept: this.kept,
      languageId,
      locale: localeForLanguage(languageId),
      viewStore: this.viewStoreFor(context.userSettings.userId, recordIdOf(context)),
      navigate: this.navigate,
      openUrl: this.openUrl,
      readPortalUrl: this.readPortalUrl,
      recordId: recordIdOf(context),
      settings: this.settingsFor(settingsTheme, languageId, recordIdOf(context), this.createWords, this.setupWords),
      startSetup: this.createWords.startSetup,
      surfaceStrings: this.surfaceStrings,
      tokenTheme: context.fluentDesignLanguage?.tokenTheme as Theme | undefined,
      weekStartsOn: weekStartFrom(dates?.firstDayOfWeek),
      words: this.words,
    };
    return React.createElement(BoardApp, { host });
  }

  public getOutputs(): IOutputs {
    return {};
  }

  public destroy(): void {
    // React unmount is handled by the platform for virtual controls; the board's listeners go with its effects.
  }
}
