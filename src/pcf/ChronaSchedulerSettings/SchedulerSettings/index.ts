import * as React from "react";

import { type Theme, webLightTheme } from "@fluentui/react-components";

import { ENGLISH_WORDS as SETUP_ENGLISH, WORD_KEYS as SETUP_KEYS, type SetupHost, type SetupWords } from "@chrona/data-wrangler";
import { ENGLISH_WORDS, SchedulerSettings as SettingsSurface, WORD_KEYS, type SettingsHost, type SettingsWords } from "@chrona/scheduler-settings";

import { SETTINGS_PREFIX, actionCaller, clientUrlOf, clockOf, createActionsOf, dateLocaleFor, hourFormatOf, navigateOf, planHostOf, recordIdOf, rowReader, rowSaver, wordsFor, zoneLabel, zoneList } from "./settingsHost";
import { formRefresherOf, savingWithFormRefresh } from "./formHost";
import type { IInputs, IOutputs } from "./generated/ManifestTypes";

/**
 * Scheduler settings on a scheduler's settings form: the surface of
 * @chrona/scheduler-settings, with Chrona Data Wrangler
 * (@chrona/data-wrangler) inside it. The board's gear opens that form as a
 * dialog over the board (Matt 2026-11-17: "PCF in a dialog on a form maybe
 * the right choice here? proven").
 *
 * The control gives the surface the form's record, the user's language and
 * the words of both packages (from the control's resx), the host's theme,
 * one read and one update of the scheduler's row through the control's own
 * Web API, the time zone list of the time zone picker, and the calls of the
 * setup actions. It is bound to the scheduler's setup column because a code
 * component on a form needs a column; it never writes it (the setup actions
 * do) and it writes the settings itself, so it never asks the platform to
 * collect an output and the form stays clean.
 */
export class SchedulerSettings
  implements ComponentFramework.ReactControl<IInputs, IOutputs>
{
  private context: ComponentFramework.Context<IInputs> | undefined;
  private words: SettingsWords | undefined;
  private setupWords: SetupWords | undefined;
  // One identity each for the form's lifetime, so the surface's effects run for a change and not for every update.
  private readonly executeAction: SetupHost["executeAction"] = actionCaller(() => clientUrlOf(this.context));
  private readonly readRow = rowReader(() => this.context?.webAPI, () => recordIdOf(this.context));
  // A saved rename shows in the form's header at once: the form's data is read again (round 3, item 8).
  private readonly saveRow = savingWithFormRefresh(rowSaver(() => this.context?.webAPI, () => recordIdOf(this.context)), () => formRefresherOf(globalThis), ["chr_name"]);
  private readonly zones = (current: string): ReturnType<SettingsHost["zones"]> => zoneList(this.context?.userSettings.languageId ?? 1033, current);
  private readonly zoneLabel = (zone: string): string => zoneLabel(this.context?.userSettings.languageId ?? 1033, zone);
  // The page's times follow the Time format, or the user's own Power Apps format, through the board's resolver.
  private readonly hourFormat = hourFormatOf(() => this.context?.userSettings.dateFormattingInfo);
  // The Auto Schedule plan: its read and Connect through the same action caller; Plan and billing opens through the
  // platform's own way to open an address (a new tab in a browser). A host with none fails the click, which the section says.
  private readonly plan = planHostOf(
    actionCaller(() => clientUrlOf(this.context)),
    () => recordIdOf(this.context),
    () => clientUrlOf(this.context),
    (url) => {
      const navigation = this.context?.navigation as Partial<ComponentFramework.Navigation> | undefined;
      if (typeof navigation?.openUrl !== "function") throw new Error("The host has no navigation.openUrl.");
      navigation.openUrl(url);
    },
  );

  // A record that is not saved yet: the create of the scheduler (the create state), through the same Web API.
  private readonly create = createActionsOf(() => this.context?.webAPI, () => this.context?.utils, () => navigateOf(globalThis));

  public init(
    context: ComponentFramework.Context<IInputs>,
    _notifyOutputChanged: () => void,
    _state: ComponentFramework.Dictionary,
  ): void {
    this.context = context;
    // Read once: the user's language does not change while the form is open. A resx without a text throws here.
    this.readWords(context);
  }

  public updateView(
    context: ComponentFramework.Context<IInputs>,
  ): React.ReactElement {
    this.context = context;
    // With modern theming on, the platform's own Fluent context themes the
    // components (platform-library dependency); the surface's provider
    // re-applies that same resolved theme, and falls back to Fluent's web
    // light theme when modern theming is off or the control runs in the test
    // harness, where there is no platform provider.
    const theme =
      (context.fluentDesignLanguage?.tokenTheme as Theme | undefined) ??
      webLightTheme;
    // init reads the words; a host that draws without it gets the same refusal.
    const { setupWords, words } = this.readWords(context);
    const languageId = context.userSettings.languageId;
    const recordId = recordIdOf(context);
    const host: SettingsHost = {
      clock: clockOf,
      create: this.create,
      hourFormat: this.hourFormat,
      languageId,
      locale: dateLocaleFor(languageId),
      plan: this.plan,
      readRow: this.readRow,
      // A record that is not saved yet has no id: the surface shows the create state.
      recordId,
      saveRow: this.saveRow,
      setup: {
        executeAction: this.executeAction,
        languageId,
        navigateTo: navigateOf(globalThis),
        recordId,
        theme,
        words: setupWords,
      },
      theme,
      words,
      zoneLabel: this.zoneLabel,
      zones: this.zones,
    };
    return React.createElement(SettingsSurface, { host });
  }

  public getOutputs(): IOutputs {
    return {};
  }

  public destroy(): void {
    // React unmount is handled by the platform for virtual controls.
  }

  private readWords(context: ComponentFramework.Context<IInputs>): { words: SettingsWords; setupWords: SetupWords } {
    const languageId = context.userSettings.languageId;
    this.words ??= wordsFor<SettingsWords>(context, languageId, WORD_KEYS, ENGLISH_WORDS, SETTINGS_PREFIX);
    this.setupWords ??= wordsFor<SetupWords>(context, languageId, SETUP_KEYS, SETUP_ENGLISH);
    return { setupWords: this.setupWords, words: this.words };
  }
}
