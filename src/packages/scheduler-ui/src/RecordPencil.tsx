import { Button, Tooltip } from "@fluentui/react-components";
import * as React from "react";

import { useFullScreen } from "./fullScreen";
import { formatString } from "./stringResources";

/*
 * The pencil that opens a record (SchedulerSurfaceProps.recordPencil; Matt 2026-11-17: "on hover show a pencil icon in
 * the top right cell corner - on click pop the resource record in the relevant MDA form"). For a host that asks, one
 * pencil shows on the resource's name cell, the bar or the side-list item the pointer is over or the focus is on, and
 * a click opens that record through the host's own way (onOpenResource, onOpenRecord). A host that passes none gets no
 * pencil: nothing is drawn and nothing listens.
 *
 * Bars and side-list items are buttons, and a button holds no button, so the pencil is drawn beside them, in their
 * parent, over their top right corner. A resource's name cell is no button: the pencil is drawn inside it.
 */

/** The host's pencil: its words and its icon. */
export interface RecordPencil {
  /** The button's name and tooltip, with {record} for the record's name: "Open {record}". */
  readonly label: string;
  /** The icon: Fluent's Edit, from the host's own bundled icons. */
  readonly icon: JSX.Element;
}

/** The narrowest bar the pencil sits on: its label keeps room beside the pencil. On a narrower one the pencil is in the hover card. */
export const PENCIL_MIN_BAR_PX = 132;
/** Fluent's small button. */
export const PENCIL_PX = 24;
const PENCIL_INSET_PX = 2;

/** Where the pencil is drawn for a target: in its top right corner, or beside it in its parent at these offsets. */
export type PencilPlace = { readonly kind: "corner" } | { readonly kind: "beside"; readonly left: number; readonly top: number };

/** What the place is worked out from: the target as the page laid it out. */
export interface PencilTarget {
  readonly tagName: string;
  readonly offsetLeft: number;
  readonly offsetTop: number;
  readonly offsetWidth: number;
  readonly offsetParent: unknown;
  readonly parentElement: unknown;
}

/** The room the pencil takes at the right end of a bar: itself and its inset on each side. */
export const PENCIL_ROOM_PX = PENCIL_PX + 2 * PENCIL_INSET_PX;

/**
 * Where the pencil goes for a target, or undefined when the target has no room for it (the hover card then holds it):
 * - a target that is no button (a resource's name cell): in its corner;
 * - a button (a bar, a chip, a side-list item) at least PENCIL_MIN_BAR_PX wide whose parent places it: beside it, over
 *   its top right corner. `room` is the free width at the bar's right end, past its name, its marks and its times,
 *   where the caller measured it: with less than the pencil takes, the bar has no room, so the pencil covers nothing;
 * - any other button: no room.
 */
export function pencilPlace(target: PencilTarget, room?: number): PencilPlace | undefined {
  if (target.tagName !== "BUTTON") {
    return { kind: "corner" };
  }
  if (target.parentElement === null || target.offsetParent !== target.parentElement || target.offsetWidth < PENCIL_MIN_BAR_PX || (room !== undefined && room < PENCIL_ROOM_PX)) {
    return undefined;
  }
  return {
    kind: "beside",
    left: target.offsetLeft + target.offsetWidth - PENCIL_PX - PENCIL_INSET_PX,
    top: target.offsetTop + PENCIL_INSET_PX,
  };
}

/** A node of the page, as far as ownTargetCell reads it. */
export interface ClosestTarget {
  closest(selector: string): ClosestTarget | null;
}

/**
 * The resource's cell a focus target stands in when the target is, or is in, a hover target of its own inside that
 * cell (data-hover-own: an extension's row summary). The focus there keeps the cell's pencil and opens no card; the
 * summary keeps its own tooltip. Undefined for every other target: one outside an own hover target, and an own hover
 * target that is in no resource's cell (a layer over a row's bars).
 */
export function ownTargetCell<T extends ClosestTarget>(target: T | null | undefined): T | undefined {
  const own = target?.closest?.("[data-hover-own]");
  return (own?.closest("[data-resource-id]") ?? undefined) as T | undefined;
}

/** The pencil's name for one record: "Open WO-1009". */
export function pencilLabel(pencil: RecordPencil, name: string): string {
  return formatString(pencil.label, { record: name });
}

export interface PencilButtonProps {
  readonly pencil: RecordPencil;
  /** The record's name, for the button's name and tooltip. */
  readonly name: string;
  readonly onOpen: () => void;
  /** "corner": in a cell's or a card's corner; "beside": over a bar's or an item's corner, at `left` and `top` in its parent. */
  readonly place: "corner" | "beside" | "card";
  readonly left?: number;
  readonly top?: number;
}

/** Fluent's subtle icon button with the record's name and a tooltip. A click opens the record and goes no further. */
export function PencilButton(props: PencilButtonProps): JSX.Element {
  const { name, onOpen, pencil, place } = props;
  const mountNode = useFullScreen()?.mountNode;
  const label = pencilLabel(pencil, name);
  const stop = (event: React.SyntheticEvent): void => event.stopPropagation();
  return (
    <Tooltip content={label} mountNode={mountNode} relationship="label">
      <Button
        appearance="subtle"
        className={`chrona-sched__pencil chrona-sched__pencil--${place}`}
        data-testid="record-pencil"
        icon={pencil.icon}
        onClick={(event) => {
          event.stopPropagation();
          onOpen();
        }}
        onDoubleClick={stop}
        size="small"
        style={place === "beside" ? { left: props.left, top: props.top } : undefined}
      />
    </Tooltip>
  );
}
