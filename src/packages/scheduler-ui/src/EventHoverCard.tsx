import * as React from "react";
import { Button, Link, Spinner } from "@fluentui/react-components";
import { ErrorCircle16Regular } from "@fluentui/react-icons";

import { HoverCardIconGlyph, OpenGlyph, PersonGlyph, WorkItemGlyph } from "./AttentionGlyph";
import { useBoardHourFormat } from "./boardLocale";
import { dateNamesFrom } from "./dateNames";
import { FlagGlyph } from "./FlagGlyph";
import { useBoardExtension, type ShiftMark } from "./extension";
import { hoverCardModel, type HoverCardEntry } from "./hoverCard";
import { NightGlyph } from "./NightGlyph";
import { PinGlyph } from "./PinGlyph";
import { ShiftMarkNote, useShiftMarks } from "./ShiftMark";
import { openKindOf } from "./solve";
import { flagReasonText } from "./stringResources";
import { useSchedulerStrings } from "./strings";

import type {
  SchedulerResource,
  SchedulerUiEvent,
} from "./types";

export interface HoverAnchorRect {
  readonly height: number;
  readonly left: number;
  readonly top: number;
  readonly width: number;
}

export interface EventHoverCardProps {
  /** Hovered element's rect in surface-wrapper coordinates. */
  readonly anchor: HoverAnchorRect;
  /** Surface wrapper size used to keep the card fully visible. */
  readonly bounds: { readonly height: number; readonly width: number };
  readonly event: SchedulerUiEvent;
  readonly resource: SchedulerResource | undefined;
  /** The pointer came onto the card (a mark with an action): the board keeps it open. */
  readonly onPointerEnter?: () => void;
  /** The pointer left the card: the board closes it. */
  readonly onPointerLeave?: () => void;
  /** The mark's action ran: the board closes the card first. */
  readonly onAction?: () => void;
  /** The board's time zone, as the toolbar's chip names it. Absent = the board shows none. */
  readonly timeZoneLabel?: string;
  /** What the Times row says for an item with no date yet (HoverCardInput.undatedText). Absent = as before. */
  readonly undatedText?: string;
  /** A host's own words for a length under an hour (MinutesWords.hoverMinutes). Absent = as before. */
  readonly minutesLength?: string;
  /**
   * The pencil that opens the item's record, in the card's top right corner, for an item too narrow to hold it
   * (SchedulerSurfaceProps.recordPencil). With it the card takes the pointer, as with a mark's action. Absent = no
   * pencil, as before.
   */
  readonly pencil?: React.ReactNode;
  /** The board steers Tab inside the card (HoverCardFrameProps.ownsTab). Absent = as before. */
  readonly ownsTab?: boolean;
  /** The card in sections, as a resource's card is (SchedulerSurfaceProps.cardDesign). Absent = the card as before. */
  readonly sections?: boolean;
}

/** Tabster's own attribute: it leaves Tab alone inside the element (FocusableProps.ignoreKeydown). */
const TABSTER_LEAVES_TAB = '{"focusable":{"ignoreKeydown":{"Tab":true}}}';

const beakSize = 8;
const edgePadding = 8;
/** The card's vertical padding (12px twice) and border (1px twice), around the content of a card that scrolls. */
const cardChromePx = 26;

interface HoverCardFrameProps {
  readonly anchor: HoverAnchorRect;
  readonly bounds: { readonly height: number; readonly width: number };
  /** The card takes the pointer and stays while the pointer is on it: it holds something to click. */
  readonly keeps: boolean;
  readonly onPointerEnter?: () => void;
  readonly onPointerLeave?: () => void;
  readonly testId: string;
  /**
   * The card's content can change size while it shows (a resource's facts arrive). It is placed where it can grow
   * without leaving the pointer: "after" its item, beside it (a row's name cell), or "under" it (a column's head).
   * Absent = above or below its item, as a shift's card.
   */
  readonly grows?: HoverCardGrows;
  /**
   * The card is never cut off at the board's edge: where it fits neither above nor below its item it stands beside
   * the item, and content taller than the board scrolls inside it (an item's card in sections, which a host's rows
   * can make tall). Absent = above or below its item, whatever its height, as before.
   */
  readonly whole?: boolean;
  /** A resource's card: one width in every state (its wait, its failure, its facts). */
  readonly ofResource?: boolean;
  /** The card in sections: a tinted head, the mark as a message bar, rows under icons. A resource's card always is. */
  readonly sections?: boolean;
  /**
   * The board steers Tab inside the card itself (hoverCardKey), for a host whose card follows the focus. The card
   * says so to the platform's focus library (Tabster, which Fluent brings), which otherwise takes Tab on the card's
   * last button out of the page before the board sees it. Absent = the card says nothing, as before.
   */
  readonly ownsTab?: boolean;
  readonly children: React.ReactNode;
}

/** Where a card that grows is placed (HoverCardFrameProps.grows). */
export type HoverCardGrows = "after" | "under";

export interface HoverCardPlacement {
  readonly beakLeft: number;
  readonly below: boolean;
  readonly left: number;
  readonly top: number;
  /** Beside its item: it has no beak. */
  readonly beside?: boolean;
  /** The most room the card has: taller content scrolls inside it, so the card is never cut off at the board's edge. */
  readonly maxHeight?: number;
}

/**
 * Where a hover card goes, in the surface's coordinates. A shift's card (no `grows`): above its item when there is
 * room, below otherwise, centred on it and kept inside the surface's sides. A card that grows keeps the pointer as it
 * grows: "after" its item it starts level with the item and moves up only as far as it must to show whole; "under"
 * its item its top stays put. Either is at most as tall as the room it has. A card shown `whole` that fits neither
 * above nor below its item stands beside it, as a card that grows "after" its item does.
 */
export function placeHoverCard(
  anchor: HoverAnchorRect,
  bounds: { readonly height: number; readonly width: number },
  card: { readonly height: number; readonly width: number },
  grows?: HoverCardGrows,
  whole?: boolean,
): HoverCardPlacement {
  const anchorCenterX = anchor.left + anchor.width / 2;
  const rawLeft = anchorCenterX - card.width / 2;
  const left = Math.max(
    edgePadding,
    Math.min(rawLeft, bounds.width - card.width - edgePadding),
  );
  const below = anchor.top - card.height - beakSize < edgePadding;
  const top = below
    ? anchor.top + anchor.height + beakSize
    : anchor.top - card.height - beakSize;
  const beakLeft = Math.max(
    14,
    Math.min(anchorCenterX - left - beakSize, card.width - 14 - beakSize * 2),
  );
  // Above its item the card would start past the board's top, and below it would end past the board's foot.
  const fitsNeither = below && top + card.height > bounds.height - edgePadding;
  if (grows === "after" || (whole === true && grows === undefined && fitsNeither)) {
    const after = anchor.left + anchor.width + beakSize;
    return {
      beakLeft,
      below: false,
      beside: true,
      left: after + card.width <= bounds.width - edgePadding ? after : Math.max(edgePadding, anchor.left - card.width - beakSize),
      maxHeight: Math.max(0, bounds.height - edgePadding * 2),
      top: Math.max(edgePadding, Math.min(anchor.top, bounds.height - card.height - edgePadding)),
    };
  }
  if (grows === "under") {
    const under = anchor.top + anchor.height + beakSize;
    return { beakLeft, below: true, left, maxHeight: Math.max(0, bounds.height - under - edgePadding), top: under };
  }
  return { beakLeft, below, left, top };
}

/** A band of the window, top to bottom, in the window's coordinates. */
export interface ShownBand {
  readonly bottom: number;
  readonly top: number;
}

/** The window's band, cut to the nearest scrolling ancestor where there is one (a form's scrolling area, under its header). */
export function bandIn(windowHeight: number, scroller?: ShownBand): ShownBand {
  return scroller ? { bottom: Math.min(windowHeight, scroller.bottom), top: Math.max(0, scroller.top) } : { bottom: windowHeight, top: 0 };
}

/** Where an element's content can be seen: the window, cut to its nearest ancestor that scrolls down, as fillHeight finds it. */
export function shownBand(element: HTMLElement): ShownBand {
  const page = element.ownerDocument;
  const view = page.defaultView;
  let node = element.parentElement;
  while (node && node !== page.body && node !== page.documentElement && !/^(auto|scroll|overlay)$/.test(view?.getComputedStyle(node).overflowY ?? "")) {
    node = node.parentElement;
  }
  const scrolls = node && node !== page.body && node !== page.documentElement ? node.getBoundingClientRect() : undefined;
  return bandIn(view?.innerHeight ?? Infinity, scrolls);
}

/** The part of the surface a band of the window shows, top to bottom, in the surface's coordinates. */
export function visibleRange(surfaceTop: number, height: number, band: ShownBand): ShownBand {
  return { bottom: Math.min(height, band.bottom - surfaceTop), top: Math.max(0, band.top - surfaceTop) };
}

/**
 * placeHoverCard inside the part of the surface that shows: on a board taller than the window or its form's scrolling
 * area (it grows with its rows and the page scrolls it) a card goes where it can be seen, never past their top or foot. A board inside
 * the window shows whole, and the card goes where placeHoverCard puts it.
 */
export function placeInView(
  anchor: HoverAnchorRect,
  bounds: { readonly height: number; readonly width: number },
  card: { readonly height: number; readonly width: number },
  range: { readonly bottom: number; readonly top: number },
  grows?: HoverCardGrows,
  whole?: boolean,
): HoverCardPlacement {
  const placed = placeHoverCard({ ...anchor, top: anchor.top - range.top }, { height: range.bottom - range.top, width: bounds.width }, card, grows, whole);
  return { ...placed, top: placed.top + range.top };
}

/**
 * Bryntum-style hover card anchored to the hovered item with a beak
 * touching it: above when there is room, flipped below otherwise, and
 * clamped inside the surface so it can never be cut off. The frame of
 * every hover card of the board: a shift's and a resource's.
 */
function HoverCardFrame(props: HoverCardFrameProps): JSX.Element {
  const { anchor, bounds, keeps } = props;
  const cardRef = React.useRef<HTMLDivElement | null>(null);
  const [placement, setPlacement] = React.useState<HoverCardPlacement>();
  // Counts the card's changes of size: each places it again.
  const [resized, setResized] = React.useState(0);
  const grows = props.grows;
  const whole = props.whole === true;
  // A card whose height is capped to the room it has is placed again once the cap has taken hold.
  const resizes = grows !== undefined || whole;

  React.useLayoutEffect(() => {
    const card = cardRef.current;
    if (!card) {
      return;
    }
    // The surface's part that shows (the window, inside the form's scrolling area): the card's containing block is the surface.
    const surface = card.offsetParent as HTMLElement | null;
    const range = surface ? visibleRange(surface.getBoundingClientRect().top, bounds.height, shownBand(surface)) : { bottom: bounds.height, top: 0 };
    setPlacement(placeInView(anchor, bounds, { height: card.offsetHeight, width: card.offsetWidth }, range, grows, whole));
  }, [anchor, bounds, grows, resized, whole]);

  React.useEffect(() => {
    const card = cardRef.current;
    if (!resizes || !card || typeof ResizeObserver === "undefined") {
      return undefined;
    }
    const observer = new ResizeObserver(() => setResized((count) => count + 1));
    observer.observe(card);
    return () => observer.disconnect();
  }, [resizes]);

  return (
    <div
      className={[
        "chrona-sched__hover-card",
        placement?.below ? "chrona-sched__hover-card--below" : undefined,
        keeps ? "chrona-sched__hover-card--action" : undefined,
        props.ofResource ? "chrona-sched__hover-card--resource" : undefined,
        props.ofResource || props.sections ? "chrona-sched__hover-card--sections" : undefined,
      ]
        .filter(Boolean)
        .join(" ")}
      data-testid={props.testId}
      onMouseEnter={keeps ? props.onPointerEnter : undefined}
      onMouseLeave={keeps ? props.onPointerLeave : undefined}
      ref={cardRef}
      style={{
        left: placement?.left ?? anchor.left,
        top: placement?.top ?? anchor.top,
        visibility: placement ? "visible" : "hidden",
      }}
      {...(props.ownsTab ? { "data-tabster": TABSTER_LEAVES_TAB } : {})}
    >
      {resizes ? (
        // A card that grows is never taller than the room it has: its content scrolls inside it. The card's own
        // padding and border (cardChromePx) are no part of what scrolls.
        <div className="chrona-sched__hover-card-body" style={placement?.maxHeight === undefined ? undefined : { maxHeight: Math.max(0, placement.maxHeight - cardChromePx) }}>
          {props.children}
        </div>
      ) : (
        props.children
      )}
      {placement?.beside ? null : (
        <span
          aria-hidden="true"
          className="chrona-sched__hover-card-beak"
          style={{ left: placement?.beakLeft ?? 14 }}
        />
      )}
    </div>
  );
}

/** Where a key was pressed, for a hover card that is open (hoverCardKey). */
export interface HoverCardKeyPlace {
  /** On the card's item (a bar, a side-list item, a resource's name cell), or on something in the card. */
  readonly on: "item" | "card";
  /** How many buttons the card holds. */
  readonly buttons: number;
  /** In the card: on its first thing to focus, and on its last. */
  readonly first?: boolean;
  readonly last?: boolean;
}

/** What a key does to an open hover card and the focus (hoverCardKey). */
export type HoverCardKeyMove = "intoCard" | "backToItem" | "pastCard" | "close";

/**
 * The keyboard's way into a hover card that holds a button, for a host whose card follows the focus (hoverOnFocus):
 * the card comes straight after its item in the Tab order. Tab on the item goes to the card's first button; Shift+Tab
 * on that button goes back to the item; Tab on the card's last button goes on from the item, to what follows it; Esc
 * closes the card, and from inside it gives the focus back to the item. Every other key, and Tab on the item of a
 * card with no button, is left alone.
 */
export function hoverCardKey(key: { readonly key: string; readonly shiftKey: boolean }, place: HoverCardKeyPlace): HoverCardKeyMove | undefined {
  if (key.key === "Escape") {
    return "close";
  }
  if (key.key !== "Tab") {
    return undefined;
  }
  if (place.on === "item") {
    return !key.shiftKey && place.buttons > 0 ? "intoCard" : undefined;
  }
  if (key.shiftKey) {
    return place.first === true ? "backToItem" : undefined;
  }
  return place.last === true ? "pastCard" : undefined;
}

/** A shift's hover card. */
export function EventHoverCard(props: EventHoverCardProps): JSX.Element {
  const { anchor, bounds, event, resource } = props;
  const strings = useSchedulerStrings();
  const hourFormat = useBoardHourFormat();
  const dateNames = dateNamesFrom(strings);
  const shiftMark = useShiftMarks()(event);
  const extension = useBoardExtension();

  // An extension's own lines take the fields' place (BoardExtension.hoverEntries).
  const extensionEntries = extension?.hoverEntries?.(event);
  const model = hoverCardModel(event, {
    dateNames,
    ...(extensionEntries ? { extensionEntries } : {}),
    hourFormat,
    ...(props.sections ? { icons: true } : {}),
    openWork: event.onCall === true || openKindOf(event, extension?.openShift) !== undefined,
    ...(resource ? { resourceName: resource.name } : {}),
    strings: props.minutesLength === undefined ? strings : { ...strings, hoverMinutes: props.minutesLength },
    ...(props.timeZoneLabel ? { timeZoneLabel: props.timeZoneLabel } : {}),
    ...(props.undatedText !== undefined ? { undatedText: props.undatedText } : {}),
  });

  // A mark with an action makes the card one to point at: it takes the pointer and offers the action as a link.
  const action = shiftMark?.action;
  const pencil = props.pencil ?? null;
  return (
    <HoverCardFrame
      anchor={anchor}
      bounds={bounds}
      keeps={action !== undefined || pencil !== null || hoverEntriesLink(extensionEntries)}
      onPointerEnter={props.onPointerEnter}
      onPointerLeave={props.onPointerLeave}
      {...(props.ownsTab ? { ownsTab: true } : {})}
      {...(props.sections ? { sections: true, whole: true } : {})}
      testId="event-hover-card"
    >
      {/* The status as a chip beside the title, never also as a row; pinned as a mark (Matt 2026-11-13). */}
      <div className="chrona-sched__hover-card-head">
        {props.sections ? (
          <span aria-hidden="true" className="chrona-sched__hover-card-avatar">
            <WorkItemGlyph />
          </span>
        ) : null}
        <span className="chrona-sched__hover-card-title">{model.title}</span>
        {model.status ? (
          <span
            className={`chrona-sched__hover-card-status chrona-sched__hover-card-status--${model.status.tone}`}
            data-testid="hover-card-status"
          >
            {model.status.text}
          </span>
        ) : null}
        {model.pinned ? (
          <span aria-label={strings.hoverPinned} className="chrona-sched__hover-card-pin" data-testid="hover-card-pinned" role="img">
            <PinGlyph />
          </span>
        ) : null}
        {pencil !== null ? <span className="chrona-sched__hover-card-pencil">{pencil}</span> : null}
      </div>
      {model.chips.length > 0 ? (
        <div className="chrona-sched__hover-card-chips" data-testid="hover-card-chips">
          {model.chips.map((chip) => (
            <span className="chrona-sched__hover-card-chip" data-kind={chip.kind} key={chip.kind}>
              {chip.kind === "night" ? <NightGlyph /> : null}
              {chip.label}
            </span>
          ))}
        </div>
      ) : null}
      {shiftMark ? <ShiftMarkNote className="chrona-sched__hover-card-mark" mark={shiftMark} /> : null}
      {action ? (
        <button
          className="chrona-sched__hover-card-action"
          data-testid="hover-card-action"
          onClick={() => {
            props.onAction?.();
            action.run();
          }}
          type="button"
        >
          {action.label}
        </button>
      ) : null}
      <HoverCardRows entries={model.when} testId="hover-card-when" />
      <HoverCardRows entries={model.details} testId="hover-card-details" />
      {event.flag ? (
        <p className="chrona-sched__hover-card-note">
          <FlagGlyph />
          <span>{flagReasonText(strings, event.flag)}</span>
        </p>
      ) : null}
    </HoverCardFrame>
  );
}

/**
 * What a host says in a resource's hover card (SchedulerSurfaceProps.resourceCard), under the resource's name. Each
 * part is in the place and the style the same part has in a shift's card.
 */
export interface ResourceCard {
  /** The resource's mark, as a shift's: its glyph, and in `details` its heading, its reasons and its closing line. */
  readonly mark?: ShiftMark;
  /** The rows the host knows at once, such as the group. */
  readonly entries?: readonly HoverCardEntry[];
  /**
   * What follows the rows, drawn by the host: the facts it asks for when the card opens (rows through HoverCardRows),
   * its wait while it asks, or its failure with a way to try again.
   */
  readonly more?: React.ReactNode;
}

export interface ResourceHoverCardProps {
  readonly anchor: HoverAnchorRect;
  readonly bounds: { readonly height: number; readonly width: number };
  readonly resource: SchedulerResource;
  readonly card: ResourceCard;
  /** Where the card is placed: "after" a row's name cell, "under" a column's head. */
  readonly grows: HoverCardGrows;
  readonly onPointerEnter?: () => void;
  readonly onPointerLeave?: () => void;
  /** The board steers Tab inside the card (HoverCardFrameProps.ownsTab). */
  readonly ownsTab?: boolean;
}

/**
 * A resource's hover card: the frame, the heading, the mark's note and the rows of a shift's card. It takes the
 * pointer, since it can hold a way to try again. It holds no pencil: the resource's name cell always has one.
 */
export function ResourceHoverCard(props: ResourceHoverCardProps): JSX.Element {
  const { card, resource } = props;
  return (
    <HoverCardFrame
      anchor={props.anchor}
      bounds={props.bounds}
      grows={props.grows}
      keeps
      ofResource
      onPointerEnter={props.onPointerEnter}
      onPointerLeave={props.onPointerLeave}
      {...(props.ownsTab ? { ownsTab: true } : {})}
      testId="resource-hover-card"
    >
      <div className="chrona-sched__hover-card-head">
        <span aria-hidden="true" className="chrona-sched__hover-card-avatar">
          <PersonGlyph />
        </span>
        <span className="chrona-sched__hover-card-title">{resource.name}</span>
      </div>
      {card.mark ? <ShiftMarkNote className="chrona-sched__hover-card-mark" mark={card.mark} /> : null}
      {card.entries && card.entries.length > 0 ? <HoverCardRows entries={card.entries} testId="hover-card-details" /> : null}
      {card.more}
    </HoverCardFrame>
  );
}

/** Whether an extension's rows hold a link (HoverCardEntry.link): a card that does takes the pointer. */
export function hoverEntriesLink(entries: readonly HoverCardEntry[] | undefined): boolean {
  return entries?.some((entry) => entry.link !== undefined) === true;
}

/** One block of a hover card's rows, under a rule: each row's label over its value, over its tags, over its small table or over its link. */
export function HoverCardRows({ entries, testId }: { readonly entries: readonly HoverCardEntry[]; readonly testId: string }): JSX.Element {
  return (
    <dl className="chrona-sched__hover-card-grid" data-testid={testId}>
      {entries.map((entry, index) =>
        entry.state ? (
          // Rows that are not there yet: read now, or not read. The label is the whole row, in the labels' column.
          <div
            className={["chrona-sched__hover-card-wide", entry.rule ? "chrona-sched__hover-card-ruled" : undefined, entry.state === "failed" ? "chrona-sched__hover-card-failed" : "chrona-sched__hover-card-busy"].filter(Boolean).join(" ")}
            data-state={entry.state}
            key={`${entry.label}-${index}`}
            role="status"
          >
            <dt>
              <span className="chrona-sched__hover-card-icon">{entry.state === "busy" ? <Spinner size="extra-tiny" /> : <ErrorCircle16Regular />}</span>
              {entry.label}
            </dt>
            {entry.action ? (
              <dd>
                <Button data-testid="hover-card-action" onClick={entry.action.onSelect} size="small">
                  {entry.action.label}
                </Button>
              </dd>
            ) : null}
          </div>
        ) : (
        <div
          className={[entry.wide ? "chrona-sched__hover-card-wide" : undefined, entry.rule ? "chrona-sched__hover-card-ruled" : undefined].filter(Boolean).join(" ") || undefined}
          key={`${entry.label}-${index}`}
          {...(entry.icon ? { "data-icon": entry.icon } : {})}
        >
          <dt>
            {entry.icon ? (
              <span className="chrona-sched__hover-card-icon">
                <HoverCardIconGlyph icon={entry.icon} />
              </span>
            ) : null}
            {entry.label}
          </dt>
          {entry.tags && entry.tags.length > 0 ? (
            <dd aria-label={entry.value} className="chrona-sched__hover-card-tags">
              {entry.tags.map((tag, tagIndex) => (
                <span
                  className={tag.look === "filled" ? "chrona-sched__tag chrona-sched__tag--filled" : "chrona-sched__tag"}
                  data-look={tag.look ?? "outline"}
                  key={`${tag.label}-${tagIndex}`}
                  title={tag.label}
                >
                  {tag.label}
                </span>
              ))}
            </dd>
          ) : entry.pairs && entry.pairs.length > 0 ? (
            <dd className="chrona-sched__hover-card-pairs">
              {entry.pairs.map((pair, pairIndex) => (
                <React.Fragment key={`${pairIndex}-${pair.label}`}>
                  <span className="chrona-sched__hover-card-pair-label">{pair.label}</span>
                  <span className="chrona-sched__hover-card-pair-value" {...(pair.tone ? { "data-tone": pair.tone } : {})}>
                    <span className="chrona-sched__hover-card-pair-text">{pair.value}</span>
                    {pair.note ? <span className="chrona-sched__hover-card-pair-note">{pair.note}</span> : null}
                  </span>
                </React.Fragment>
              ))}
            </dd>
          ) : entry.link ? (
            // Fluent's Link as a button: the host opens the target, and Tab reaches it with the card's other buttons.
            <dd className="chrona-sched__hover-card-link">
              <Link as="button" data-testid="hover-card-link" onClick={entry.link.onOpen} {...(entry.link.name !== undefined ? { "aria-label": entry.link.name } : {})}>
                {entry.link.label}
                {entry.link.external ? (
                  <span aria-hidden="true" className="chrona-sched__hover-card-link-open">
                    <OpenGlyph />
                  </span>
                ) : null}
              </Link>
            </dd>
          ) : (
            <dd>{entry.value}</dd>
          )}
        </div>
        ),
      )}
    </dl>
  );
}
