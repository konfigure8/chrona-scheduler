import { type GriffelStyle, tokens } from "@fluentui/react-components";

/**
 * The board's scrollbar: every part of the board that scrolls (the timeline, the layouts, the side list, the run
 * dialogs' body) draws this one, always shown, never an overlay that hides while the pointer is elsewhere (Matt
 * 2026-11-22: "need a scrollbar - content clipped"). The thumb is Fluent's soft foreground on the neutral track, which
 * keeps 3:1 against the track in light and dark themes.
 *
 * `scope` "self" styles the element's own scrollbar (`"::-webkit-scrollbar"`); "inside" styles every scrollbar inside
 * the element (`"& ::-webkit-scrollbar"`).
 */
export function boardScrollbar(scope: "self" | "inside"): GriffelStyle {
  const at = scope === "self" ? "" : "& ";
  return {
    [`${at}::-webkit-scrollbar`]: {
      height: "12px",
      width: "12px",
    },
    [`${at}::-webkit-scrollbar-track`]: {
      backgroundColor: tokens.colorNeutralBackground3,
    },
    [`${at}::-webkit-scrollbar-thumb`]: {
      backgroundClip: "content-box",
      backgroundColor: tokens.colorNeutralForeground3,
      border: "3px solid transparent",
      borderRadius: tokens.borderRadiusCircular,
    },
    [`${at}::-webkit-scrollbar-thumb:hover`]: {
      backgroundColor: tokens.colorNeutralForeground2,
    },
    [`${at}::-webkit-scrollbar-corner`]: {
      backgroundColor: tokens.colorNeutralBackground3,
    },
  };
}
