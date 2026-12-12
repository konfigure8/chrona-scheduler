import {
  colorSchemeOf,
  fluentDarkTheme,
  fluentLightTheme,
  readableTextOn,
  themeToCssVariables,
} from "../src/theme";
import { eventFill, TINT_FILL_PERCENT } from "../src/viewConfig";
import type { SchedulerUiEvent } from "../src/types";

function mapsTokensToCssVariables(): void {
  const variables = themeToCssVariables({
    background: "#111111",
    brand: "#222222",
  });
  assertEqual(variables["--csui-bg"], "#111111");
  assertEqual(variables["--csui-brand"], "#222222");
  assertEqual(Object.keys(variables).length, 2);
}

function presetsCoverEveryToken(): void {
  const lightVariables = themeToCssVariables(fluentLightTheme);
  const darkVariables = themeToCssVariables(fluentDarkTheme);
  assertEqual(Object.keys(lightVariables).length, 39);
  assertEqual(Object.keys(darkVariables).length, 39);
  // Fluent's own dark neutrals: Background1 is the canvas, Background2
  // sits under it. hostTheme.spec asserts both presets against the
  // real @fluentui/react-theme package.
  assertEqual(darkVariables["--csui-bg"], "#292929");
  assertEqual(darkVariables["--csui-text"], "#ffffff");
  // Warning triple (generation flags), Fluent v9 status warning values.
  assertEqual(lightVariables["--csui-warn"], "#bc4b09");
  assertEqual(darkVariables["--csui-warn"], "#faa06b");
  // Success triple (period status chips), Fluent v9 status success.
  assertEqual(lightVariables["--csui-success"], "#0e700e");
  assertEqual(darkVariables["--csui-success"], "#54b054");
  // RAG triple (the Workforce hours bar): Fluent v9 status BorderActive,
  // lighter in dark so the fill holds contrast on a dark surface.
  assertEqual(lightVariables["--csui-rag-red"], "#c50f1f");
  assertEqual(lightVariables["--csui-rag-amber"], "#f7630c");
  assertEqual(lightVariables["--csui-rag-green"], "#107c10");
  assertEqual(darkVariables["--csui-rag-red"], "#dc626d");
  assertEqual(darkVariables["--csui-rag-amber"], "#faa06b");
  assertEqual(darkVariables["--csui-rag-green"], "#54b054");
  // Text on a maker's colour: static, the same in both modes.
  for (const variables of [lightVariables, darkVariables]) {
    assertEqual(variables["--csui-text-static"], "#242424");
    assertEqual(variables["--csui-text-static-inverted"], "#ffffff");
  }
  assertEqual(
    Object.keys(lightVariables).sort().join(","),
    Object.keys(darkVariables).sort().join(","),
  );
}

function assertEqual<T>(actual: T, expected: T): void {
  if (actual !== expected) {
    throw new Error(`Expected ${String(expected)}, received ${String(actual)}`);
  }
}

// Native fields and pickers follow a dark host: the scheme comes from the background.
function readsTheSchemeFromTheBackground(): void {
  assertEqual(colorSchemeOf(fluentDarkTheme.background), "dark");
  assertEqual(colorSchemeOf(fluentLightTheme.background), "light");
  assertEqual(colorSchemeOf("#fff"), "light");
  assertEqual(colorSchemeOf("rgb(41, 41, 41)"), "dark");
  assertEqual(colorSchemeOf("var(--x)"), undefined);
  assertEqual(colorSchemeOf(undefined), undefined);
}

// A maker's colour gets text that reads on it in any theme: dark on pale, white on deep.
function picksTextThatReadsOnAColour(): void {
  assertEqual(readableTextOn("#fde7e9"), "var(--csui-text-static)");
  assertEqual(readableTextOn("#c7e0f4"), "var(--csui-text-static)");
  assertEqual(readableTextOn("#0f6cbd"), "var(--csui-text-static-inverted)");
  assertEqual(readableTextOn("rgb(17, 94, 163)"), "var(--csui-text-static-inverted)");
  assertEqual(readableTextOn("#fde7e9cc"), "var(--csui-text-static)");
  assertEqual(readableTextOn("#0f6cbd80"), "var(--csui-text-static-inverted)");
  assertEqual(readableTextOn("var(--x)"), undefined);
  assertEqual(readableTextOn(undefined), undefined);
  const event = {
    color: "#fde7e9",
    end: new Date(2026, 9, 19, 14),
    id: "e1",
    start: new Date(2026, 9, 19, 6),
    title: "Front of house",
  } as SchedulerUiEvent;
  assertEqual(eventFill(event, undefined).background, "#fde7e9");
  assertEqual(eventFill(event, undefined).color, "var(--csui-text-static)");
  // A ghost keeps the stylesheet's fill and text.
  assertEqual(Object.keys(eventFill({ ...event, review: "ghost" }, undefined)).length, 0);
  assertEqual(Object.keys(eventFill({ ...event, color: undefined }, undefined)).length, 0);
}

/** WCAG contrast of two "#rrggbb" colours. */
function contrast(one: string, other: string): number {
  const luminance = (hex: string): number => {
    const [red, green, blue] = [1, 3, 5].map((at) => {
      const share = parseInt(hex.slice(at, at + 2), 16) / 255;
      return share <= 0.03928 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
    }) as [number, number, number];
    return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
  };
  const [light, dark] = [luminance(one), luminance(other)].sort((a, b) => b - a) as [number, number];
  return (light + 0.05) / (dark + 0.05);
}

// A host that asks for a tint (a customer's own colours) gets a soft fill and the board's own text: at least 4.5:1 on
// the tint of any colour, on the light surface and on the dark one.
function drawsAnyColourAsATintThatReads(): void {
  const hex = (channel: number): string => Math.round(channel).toString(16).padStart(2, "0");
  // The tint as the browser mixes it: so much of the colour, the rest the surface.
  const tinted = (fill: number[], surface: number[]): string => `#${fill.map((channel, index) => hex((channel * TINT_FILL_PERCENT + (surface[index] as number) * (100 - TINT_FILL_PERCENT)) / 100)).join("")}`;
  // The board's surface and text, light and dark (styles.css: --csui-bg and --csui-text).
  const themes: readonly { surface: number[]; text: string }[] = [
    { surface: [255, 255, 255], text: "#242424" },
    { surface: [31, 31, 31], text: "#ffffff" },
  ];
  let fills = 0;
  for (let red = 0; red <= 255; red += 15) {
    for (let green = 0; green <= 255; green += 15) {
      for (let blue = 0; blue <= 255; blue += 15) {
        for (const theme of themes) {
          const tint = tinted([red, green, blue], theme.surface);
          if (contrast(tint, theme.text) < 4.5) {
            throw new Error(`Expected at least 4.5:1 on the tint ${tint}, received ${contrast(tint, theme.text).toFixed(2)} with ${theme.text}`);
          }
        }
        fills += 1;
      }
    }
  }
  assertEqual(fills, 18 * 18 * 18);
  const event = { color: "#8a8a8a", end: new Date(2026, 9, 19, 14), id: "e1", start: new Date(2026, 9, 19, 6), title: "Front of house" } as SchedulerUiEvent;
  // Absent = the colour fills the item with the static texts, as before: the same answer as the function every other host's path uses.
  assertEqual(eventFill(event, undefined).color, readableTextOn("#8a8a8a"));
  assertEqual(eventFill(event, undefined).color, "var(--csui-text-static)");
  assertEqual(eventFill({ ...event, color: "#777777" }, undefined).color, "var(--csui-text-static-inverted)");
  assertEqual(eventFill(event, undefined).background, "#8a8a8a");
  assertEqual(Object.keys(eventFill(event, undefined)).sort().join(","), "background,color");
  // With the input: a tint of the colour, a stronger edge, a stripe of the full colour, and no text colour of its own.
  const tint = eventFill({ ...event, color: "#ff5a00", colorStyle: "tint" }, undefined);
  assertEqual(tint.background, "color-mix(in srgb, #ff5a00 18%, var(--csui-bg))");
  assertEqual(tint.borderColor, "color-mix(in srgb, #ff5a00 45%, var(--csui-bg))");
  assertEqual(tint.borderLeftColor, "#ff5a00");
  assertEqual(tint.borderLeftWidth, 3);
  assertEqual(tint.color, undefined);
  // An item with no colour is drawn as before, with the input too; a ghost keeps the stylesheet's.
  assertEqual(Object.keys(eventFill({ ...event, color: undefined, colorStyle: "tint" } as SchedulerUiEvent, undefined)).length, 0);
  assertEqual(Object.keys(eventFill({ ...event, colorStyle: "tint", review: "ghost" }, undefined)).length, 0);
}

mapsTokensToCssVariables();
presetsCoverEveryToken();
readsTheSchemeFromTheBackground();
picksTextThatReadsOnAColour();

console.log("theme tests passed");
drawsAnyColourAsATintThatReads();
