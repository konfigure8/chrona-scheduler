import * as React from "react";
import { Button, Input, makeStyles, MenuDivider, MenuItem, MenuList, mergeClasses, Popover, PopoverSurface, PopoverTrigger, shorthands, Switch, tokens, Tooltip } from "@fluentui/react-components";
import { CheckboxChecked20Filled, CheckboxUnchecked20Regular, ChevronDown16Regular, Dismiss16Regular, Search16Regular } from "@fluentui/react-icons";

import { keyColor, type MapFocus, onlySwitch, pickerReads } from "./boardMapPanel";
import { REVIEW_SHOWS, type ReviewShow } from "./boardMapReview";
import { type BoardWords, fill } from "./boardStrings";

/*
 * The second row of the map panel's header (brief S17, "The map: design", The header; Matt 2026-11-23: "an efficient,
 * intuitive way to filter/show/clear zoom is imperative"; "quiet, with the only this route switch"; "Hold several
 * Ctrl+click a second route or name to keep two or more strong"): whose routes the map shows, and whether the others
 * are hidden. One control carries the question: the routes picker rests on "All routes", names the row in focus with
 * its key mark and a ✕, or says how many rows are in focus; its list holds the board's rows, each a checkbox, with
 * typing to find a name. Beside it, the switch Only this route. In review, at the row's trailing end (or on a line of
 * its own in a narrow panel), Before, Proposed and Both: which routes of the rows in focus the map draws.
 *
 * The rules (what the picker reads, the switch's words and state) are boardMapPanel.ts's.
 */

/** A row as the picker lists it. */
export interface PickerRoute {
  readonly row: string;
  readonly name: string;
  readonly initials: string;
  readonly color: string;
  /** Its stops on the map's day, with and without a place. */
  readonly stops: number;
}

const KEY_PX = 18;
/** The picker names up to this many rows by their key marks before its count. */
const KEYS_SHOWN = 3;

const useStyles = makeStyles({
  row: {
    alignItems: "center",
    ...shorthands.borderBottom(tokens.strokeWidthThin, "solid", tokens.colorNeutralStroke2),
    boxSizing: "border-box",
    columnGap: tokens.spacingHorizontalS,
    display: "flex",
    flexShrink: 0,
    minHeight: "40px",
    paddingBlock: tokens.spacingVerticalXS,
    paddingInline: tokens.spacingHorizontalM,
  },
  // The pill: the picker's button and, with a row in focus, the ✕ that clears it, in one outline.
  pill: {
    alignItems: "center",
    backgroundColor: tokens.colorNeutralBackground1,
    ...shorthands.border(tokens.strokeWidthThin, "solid", tokens.colorNeutralStroke1),
    borderRadius: tokens.borderRadiusCircular,
    boxSizing: "border-box",
    display: "inline-flex",
    flexShrink: 1,
    height: "28px",
    minWidth: 0,
    ":hover": { ...shorthands.borderColor(tokens.colorNeutralStroke1Hover) },
  },
  pillOn: { backgroundColor: tokens.colorNeutralBackground1Selected, ...shorthands.borderColor(tokens.colorCompoundBrandStroke) },
  pick: {
    alignItems: "center",
    backgroundColor: "transparent",
    ...shorthands.borderStyle("none"),
    borderRadius: tokens.borderRadiusCircular,
    color: tokens.colorNeutralForeground1,
    columnGap: tokens.spacingHorizontalXS,
    cursor: "pointer",
    display: "inline-flex",
    fontFamily: tokens.fontFamilyBase,
    fontSize: tokens.fontSizeBase200,
    fontWeight: tokens.fontWeightSemibold,
    height: "100%",
    lineHeight: tokens.lineHeightBase200,
    minWidth: 0,
    paddingBlock: 0,
    paddingInlineEnd: tokens.spacingHorizontalS,
    paddingInlineStart: tokens.spacingHorizontalM,
    ":focus-visible": { outlineColor: tokens.colorStrokeFocus2, outlineOffset: "1px", outlineStyle: "solid", outlineWidth: tokens.strokeWidthThick },
  },
  pickFocused: { paddingInlineEnd: tokens.spacingHorizontalXXS, paddingInlineStart: tokens.spacingHorizontalXS },
  pickOff: { color: tokens.colorNeutralForegroundDisabled, cursor: "not-allowed" },
  pickText: { minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
  chevron: { color: tokens.colorNeutralForeground3, display: "inline-flex", flexShrink: 0 },
  keys: { display: "inline-flex", flexShrink: 0 },
  keyNext: { marginInlineStart: tokens.spacingHorizontalXXS },
  // A name's checkbox in the list: ticked in the brand colour, empty in the neutral one.
  box: { color: tokens.colorNeutralForeground3, display: "inline-flex" },
  boxOn: { color: tokens.colorCompoundBrandForeground1 },
  boxOff: { color: tokens.colorNeutralForegroundDisabled },
  clear: { borderRadius: tokens.borderRadiusCircular, flexShrink: 0, height: "24px", marginInlineEnd: "1px", maxWidth: "24px", minWidth: "24px", width: "24px" },
  grow: { flexGrow: 1 },
  only: { flexShrink: 0 },
  onlyLabel: { fontSize: tokens.fontSizeBase200, lineHeight: tokens.lineHeightBase200, whiteSpace: "nowrap" },
  key: {
    alignItems: "center",
    backgroundColor: tokens.colorNeutralBackground1,
    borderRadius: tokens.borderRadiusMedium,
    ...shorthands.borderStyle("solid"),
    ...shorthands.borderWidth("2px"),
    boxSizing: "border-box",
    color: tokens.colorNeutralForeground1,
    display: "inline-flex",
    flexShrink: 0,
    fontFamily: tokens.fontFamilyBase,
    fontSize: "9px",
    fontWeight: tokens.fontWeightBold,
    height: `${KEY_PX}px`,
    justifyContent: "center",
    letterSpacing: "-0.2px",
    lineHeight: 1,
    width: `${KEY_PX}px`,
  },
  surface: { boxSizing: "border-box", display: "flex", flexDirection: "column", maxWidth: "calc(100vw - 32px)", padding: tokens.spacingHorizontalS, rowGap: tokens.spacingVerticalXS, width: "304px" },
  list: { maxHeight: "288px", overflowX: "hidden", overflowY: "auto" },
  // What stands beside a name (its stops, or why it is not offered) breaks onto a second line before it widens the list.
  beside: { flexShrink: 1, minWidth: 0, textAlign: "end", whiteSpace: "normal" },
  option: { alignItems: "center", columnGap: tokens.spacingHorizontalS, display: "inline-flex", minWidth: 0 },
  optionName: { minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
  note: { color: tokens.colorNeutralForeground3, fontSize: tokens.fontSizeBase200, lineHeight: tokens.lineHeightBase200, paddingBlock: tokens.spacingVerticalXS, paddingInline: tokens.spacingHorizontalS },
  hint: { ...shorthands.borderTop(tokens.strokeWidthThin, "solid", tokens.colorNeutralStroke2), marginBlockStart: tokens.spacingVerticalXS },
  // The board's own segmented pill (chrona-sched__mode-pill); with no row in focus it changes nothing, so it is off.
  showOff: { cursor: "not-allowed", opacity: 0.6 },
  showTabOff: { cursor: "not-allowed" },
  showRow: { justifyContent: "flex-start" },
});

/** In review: which routes of the rows in focus are drawn, and whether the control can act (a row is in focus). */
export interface ReviewShowControl {
  readonly show: ReviewShow;
  readonly offered: boolean;
  readonly onShow: (show: ReviewShow) => void;
  /** The panel is narrow: the control takes a line of its own under the routes picker. */
  readonly ownLine: boolean;
}

/**
 * A route's key: its start place's own mark, a square in the route's colour with the resource's initials. The same
 * mark on the map, in the picker and after the resource's name on its row. The initials are in the board's own text
 * colour and the border is the route's colour where it reads on the board's ground (keyColor), so the key reads in
 * light and dark whatever colour a customer gave the resource.
 */
export function RouteKey(props: { readonly color: string; readonly initials: string; readonly dark: boolean; readonly className?: string; readonly testId?: string }): JSX.Element {
  const styles = useStyles();
  return (
    <span aria-hidden="true" className={mergeClasses(styles.key, props.className)} data-testid={props.testId} style={{ borderColor: keyColor(props.color, props.dark) }}>
      {props.initials}
    </span>
  );
}

export interface MapRoutesProps {
  readonly words: BoardWords;
  /** The board's rows, in the board's order. */
  readonly routes: readonly PickerRoute[];
  readonly focus: MapFocus;
  /** The map's day, as the header says it. */
  readonly dayLabel: string;
  /** "5 stops", "1 stop". */
  readonly stopsOf: (count: number) => string;
  /** A plain pick: the focus moves to that one row. */
  readonly onOne: (row: string) => void;
  /** Ctrl+click, Space on a name: the row joins the focus or leaves it. */
  readonly onToggle: (row: string) => void;
  readonly onClear: () => void;
  readonly onOnly: (on: boolean) => void;
  readonly mountNode: HTMLElement | null | undefined;
  readonly dark: boolean;
  /** The map shows no routes (loading, unreachable, not connected, nothing on the day): the picker and the switch are disabled, and this sentence says why. */
  readonly unavailable?: string;
  /** A run's plan is in review: Before, Proposed and Both. */
  readonly review?: ReviewShowControl;
}

const SHOW_TAB = "scheduler-board-map-show";

/** Before, Proposed and Both as the board's segmented pill: a tab list, the arrow keys move along it. Off, with its reason, while no row is in focus. */
function ReviewShowPicker(props: { readonly control: ReviewShowControl; readonly words: BoardWords; readonly mountNode: HTMLElement | null | undefined; readonly unavailable?: string }): JSX.Element {
  const styles = useStyles();
  const { control, words } = props;
  const offered = control.offered && props.unavailable === undefined;
  const label: Record<ReviewShow, string> = { before: words.sbMapBefore, both: words.sbMapBoth, proposed: words.sbMapProposed };
  const tabs = React.useRef<HTMLSpanElement>(null);
  const pick = (show: ReviewShow): void => {
    control.onShow(show);
    tabs.current?.querySelector<HTMLButtonElement>(`[data-show="${show}"]`)?.focus();
  };
  const pill = (
    <span
      aria-disabled={!offered}
      aria-label={words.sbMapShowPicker}
      className={mergeClasses("chrona-sched__mode-pill", !offered && styles.showOff)}
      data-show={control.show}
      data-testid={SHOW_TAB}
      onKeyDown={(event) => {
        const at = REVIEW_SHOWS.indexOf(control.show);
        const next = event.key === "ArrowRight" ? REVIEW_SHOWS[(at + 1) % REVIEW_SHOWS.length] : event.key === "ArrowLeft" ? REVIEW_SHOWS[(at + REVIEW_SHOWS.length - 1) % REVIEW_SHOWS.length] : event.key === "Home" ? REVIEW_SHOWS[0] : event.key === "End" ? REVIEW_SHOWS[REVIEW_SHOWS.length - 1] : undefined;
        if (next !== undefined && offered) {
          event.preventDefault();
          pick(next);
        }
      }}
      ref={tabs}
      role="tablist"
    >
      {REVIEW_SHOWS.map((one) => (
        <button
          aria-disabled={!offered}
          aria-selected={offered && control.show === one}
          className={mergeClasses("chrona-sched__mode-tab", !offered && styles.showTabOff)}
          data-show={one}
          data-testid={`${SHOW_TAB}-${one}`}
          key={one}
          onClick={() => offered && control.onShow(one)}
          role="tab"
          tabIndex={control.show === one ? 0 : -1}
          type="button"
        >
          {label[one]}
        </button>
      ))}
    </span>
  );
  // Off, the pill says why: the control acts on the rows in focus.
  return offered ? pill : (
    <Tooltip content={props.unavailable ?? words.sbMapOnlyRouteNeeds} mountNode={props.mountNode} positioning="below" relationship="description">
      {pill}
    </Tooltip>
  );
}

export function MapRoutes(props: MapRoutesProps): JSX.Element {
  const styles = useStyles();
  const { focus, routes, words } = props;
  const [open, setOpen] = React.useState(false);
  const [typed, setTyped] = React.useState("");
  // The pill's tooltip: under the pill, clear of the day above it, and away while the list is open.
  const [tipShown, setTipShown] = React.useState(false);
  const listRef = React.useRef<HTMLDivElement>(null);
  const pickRef = React.useRef<HTMLButtonElement>(null);
  const reads = pickerReads(focus);
  const only = onlySwitch(focus);
  const inFocus = focus.rows.flatMap((row) => routes.filter((route) => route.row === row));
  const text = reads.kind === "all" ? words.sbMapAllRoutes : reads.kind === "one" ? (inFocus[0]?.name ?? "") : fill(words.sbMapFootRoutes, { count: String(reads.count) });
  const names = inFocus.map((route) => route.name).join(", ");
  const wanted = typed.trim().toLocaleLowerCase();
  const listed = wanted === "" ? routes : routes.filter((route) => route.name.toLocaleLowerCase().includes(wanted));
  const mac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);
  const close = (): void => {
    setOpen(false);
    setTyped("");
  };
  const onlyLabel = only.words === "several" ? words.sbMapOnlyRoutes : words.sbMapOnlyRoute;
  const onlySwitchNode = (
    <Switch
      checked={only.on}
      className={styles.only}
      data-testid="scheduler-board-map-only"
      disabled={only.disabled || props.unavailable !== undefined}
      label={{ children: onlyLabel, className: styles.onlyLabel }}
      onChange={(_event, data) => props.onOnly(data.checked)}
    />
  );
  const showPicker = props.review ? <ReviewShowPicker control={props.review} mountNode={props.mountNode} words={words} {...(props.unavailable === undefined ? {} : { unavailable: props.unavailable })} /> : null;
  return (
    <React.Fragment>
    <div className={styles.row} data-testid="scheduler-board-map-routes-row">
      <span className={mergeClasses(styles.pill, reads.kind !== "all" && styles.pillOn)}>
        <Popover
          mountNode={props.mountNode}
          onOpenChange={(_event, data) => {
            setOpen(data.open && props.unavailable === undefined);
            if (!data.open) setTyped("");
          }}
          open={open && props.unavailable === undefined}
          positioning={{ align: "start", offset: 4, position: "below" }}
          trapFocus
        >
          <Tooltip
            content={props.unavailable ?? (reads.kind === "all" ? words.sbMapRoutesPicker : names)}
            mountNode={props.mountNode}
            onVisibleChange={(_event, data) => setTipShown(data.visible)}
            positioning="below-start"
            relationship="description"
            visible={tipShown && !open}
          >
            <PopoverTrigger disableButtonEnhancement>
              <button
                aria-label={`${words.sbMapRoutesPicker}: ${reads.kind === "all" ? text : names}`}
                className={mergeClasses(styles.pick, reads.kind !== "all" && styles.pickFocused, props.unavailable !== undefined && styles.pickOff)}
                data-testid="scheduler-board-map-routes"
                // Disabled, yet still taking the pointer and the keyboard, so its tooltip can say why.
                aria-disabled={props.unavailable !== undefined}
                ref={pickRef}
                type="button"
              >
                {inFocus.length > 0 ? (
                  <span className={styles.keys}>
                    {inFocus.slice(0, KEYS_SHOWN).map((route, index) => (
                      <RouteKey className={index > 0 ? styles.keyNext : undefined} color={route.color} dark={props.dark} initials={route.initials} key={route.row} />
                    ))}
                  </span>
                ) : null}
                <span className={styles.pickText}>{text}</span>
                <span aria-hidden="true" className={styles.chevron}>
                  <ChevronDown16Regular />
                </span>
              </button>
            </PopoverTrigger>
          </Tooltip>
          <PopoverSurface aria-label={words.sbMapRoutesPicker} className={styles.surface} data-testid="scheduler-board-map-routes-list">
            <Input
              aria-label={words.sbMapRoutesFind}
              contentBefore={<Search16Regular />}
              data-testid="scheduler-board-map-routes-find"
              onChange={(_event, data) => setTyped(data.value)}
              onKeyDown={(event) => {
                if (event.key === "ArrowDown") {
                  event.preventDefault();
                  listRef.current?.querySelector<HTMLElement>('[role^="menuitem"]:not([aria-disabled="true"])')?.focus();
                }
              }}
              placeholder={words.sbMapRoutesFind}
              value={typed}
            />
            <div
              className={styles.list}
              // Space ticks a name and leaves the list open (Enter picks the one name): taken here, before the item reads the key as a click.
              onKeyDownCapture={(event) => {
                const row = event.key === " " ? (event.target as HTMLElement).closest<HTMLElement>("[data-row]")?.dataset.row : undefined;
                if (row !== undefined) {
                  event.preventDefault();
                  event.stopPropagation();
                  props.onToggle(row);
                }
              }}
              onKeyUpCapture={(event) => {
                if (event.key === " " && (event.target as HTMLElement).closest("[data-row]")) {
                  event.preventDefault();
                  event.stopPropagation();
                }
              }}
              ref={listRef}
            >
              {/* The list shows the focus; a click and a key change it through the panel, never the list by itself. */}
              <MenuList aria-label={words.sbMapRoutesPicker}>
                {wanted === "" ? (
                  <React.Fragment>
                    <MenuItem
                      data-testid="scheduler-board-map-routes-all"
                      onClick={() => {
                        props.onClear();
                        close();
                      }}
                    >
                      {reads.kind === "all" ? words.sbMapAllRoutes : words.sbMapClearFocus}
                    </MenuItem>
                    <MenuDivider />
                  </React.Fragment>
                ) : null}
                {listed.map((route) => {
                  const held = focus.rows.includes(route.row);
                  // A row with nothing on the day shows nothing: it is not offered (AGENTS.md 0.2), and says why. A row in focus can always leave it.
                  const none = route.stops === 0;
                  return (
                    <MenuItem
                      aria-checked={held}
                      data-row={route.row}
                      data-testid="scheduler-board-map-routes-option"
                      disabled={none && !held}
                      // The name's checkbox: a click on the box ticks it and leaves the list open, as Ctrl+click on the name does.
                      icon={
                        <span className={mergeClasses(styles.box, held && styles.boxOn, none && !held && styles.boxOff)} data-testid="scheduler-board-map-routes-box">
                          {held ? <CheckboxChecked20Filled /> : <CheckboxUnchecked20Regular />}
                        </span>
                      }
                      key={route.row}
                      onClick={(event) => {
                        if (event.ctrlKey || event.metaKey || (event.target as HTMLElement).closest('[data-testid="scheduler-board-map-routes-box"]')) {
                          props.onToggle(route.row);
                          return;
                        }
                        props.onOne(route.row);
                        close();
                        pickRef.current?.focus();
                      }}
                      role="menuitemcheckbox"
                      secondaryContent={{ children: none ? fill(words.sbMapNoStopsOn, { date: props.dayLabel }) : props.stopsOf(route.stops), className: styles.beside }}
                    >
                      <span className={styles.option}>
                        <RouteKey color={route.color} dark={props.dark} initials={route.initials} />
                        <span className={styles.optionName}>{route.name}</span>
                      </span>
                    </MenuItem>
                  );
                })}
              </MenuList>
              {listed.length === 0 ? (
                <div className={styles.note} data-testid="scheduler-board-map-routes-none" role="status">
                  {words.sbMapRoutesNoMatch}
                </div>
              ) : null}
            </div>
            <div className={mergeClasses(styles.note, styles.hint)}>{mac ? words.sbMapRoutesSeveralMac : words.sbMapRoutesSeveral}</div>
          </PopoverSurface>
        </Popover>
        {reads.kind !== "all" ? (
          <Tooltip content={words.sbMapClearFocus} mountNode={props.mountNode} relationship="label">
            <Button appearance="subtle" className={styles.clear} data-testid="scheduler-board-map-routes-clear" icon={<Dismiss16Regular />} onClick={props.onClear} size="small" />
          </Tooltip>
        ) : null}
      </span>
      <span className={styles.grow} />
      {only.disabled || props.unavailable !== undefined ? (
        // Disabled with nothing in focus, or with no routes on the map: its tooltip says why.
        <Tooltip content={props.unavailable ?? words.sbMapOnlyRouteNeeds} mountNode={props.mountNode} positioning="below" relationship="description">
          <span data-testid="scheduler-board-map-only-needs">{onlySwitchNode}</span>
        </Tooltip>
      ) : (
        onlySwitchNode
      )}
      {showPicker && props.review?.ownLine !== true ? showPicker : null}
    </div>
    {showPicker && props.review?.ownLine === true ? (
      <div className={mergeClasses(styles.row, styles.showRow)} data-testid="scheduler-board-map-show-row">
        {showPicker}
      </div>
    ) : null}
    </React.Fragment>
  );
}
