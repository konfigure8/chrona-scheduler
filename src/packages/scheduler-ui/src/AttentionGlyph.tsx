import {
  CalendarClock20Regular,
  CalendarLtr20Regular,
  ClipboardTask20Regular,
  Clock20Regular,
  Edit20Regular,
  Flag20Regular,
  Layer20Regular,
  Location20Regular,
  LocationRipple20Regular,
  Map20Regular,
  Open16Regular,
  Person20Regular,
  Prohibited20Regular,
  Star20Regular,
  Warning12Filled,
} from "@fluentui/react-icons";

import type { HoverCardIcon } from "./hoverCard";

/** Fluent's Person icon: the avatar of a resource's hover card. */
export function PersonGlyph(): JSX.Element {
  return <Person20Regular aria-hidden="true" />;
}

/** Fluent's task icon: the avatar of a work item's hover card in sections. */
export function WorkItemGlyph(): JSX.Element {
  return <ClipboardTask20Regular aria-hidden="true" />;
}

/** The Fluent icon before a row's label in a hover card (HoverCardEntry.icon). */
export function HoverCardIconGlyph({ icon }: { readonly icon: HoverCardIcon }): JSX.Element {
  switch (icon) {
    case "calendar":
      return <CalendarLtr20Regular aria-hidden="true" />;
    case "clock":
      return <Clock20Regular aria-hidden="true" />;
    case "person":
      return <Person20Regular aria-hidden="true" />;
    case "pin":
      // A point on the map (a row that opens it), apart from "territory", which is an area.
      return <LocationRipple20Regular aria-hidden="true" />;
    case "place":
      return <Location20Regular aria-hidden="true" />;
    case "prefers":
      return <Star20Regular aria-hidden="true" />;
    case "priority":
      return <Flag20Regular aria-hidden="true" />;
    case "prohibited":
      return <Prohibited20Regular aria-hidden="true" />;
    case "skills":
      return <Layer20Regular aria-hidden="true" />;
    case "territory":
      // An area of the map, apart from "pin", which is one point on it: one idea, one icon.
      return <Map20Regular aria-hidden="true" />;
    case "window":
      return <CalendarClock20Regular aria-hidden="true" />;
  }
}

/** Fluent's Open icon: after the words of a link that leaves the app (HoverCardLink.external). */
export function OpenGlyph(): JSX.Element {
  return <Open16Regular aria-hidden="true" />;
}

/**
 * Fluent's warning glyph at the size of a mark, in the text's own color: for a mark's `glyph` (ShiftMark, with the
 * tone "attention") and a person's mark, where a host says a record wants the planner's attention. A host whose
 * bundle carries no Fluent icons of its own takes it from here.
 */
export function AttentionGlyph(): JSX.Element {
  return <Warning12Filled aria-hidden="true" />;
}

/**
 * Fluent's Edit icon at the size of a small button's icon: for the pencil that opens a record (RecordPencil.icon). A
 * host whose bundle carries no Fluent icons of its own takes it from here.
 */
export function EditGlyph(): JSX.Element {
  return <Edit20Regular aria-hidden="true" />;
}
