import * as React from "react";

import { Button, makeStyles, mergeClasses, tokens } from "@fluentui/react-components";
import { Dismiss20Regular } from "@fluentui/react-icons";
import { DialogLayer } from "@chrona/scheduler-ui";

import type { SettingsFrame, SettingsHost } from "../../../packages/scheduler-settings/src/host";
import { SchedulerSettings } from "../../../packages/scheduler-settings/src/SchedulerSettings";
import { type FrameState, closeOf } from "../../../packages/scheduler-settings/src/settingsLogic";

/*
 * Scheduler settings as the board's own dialog (Matt 2026-11-25: "ruled: Settings open inside the board"; "We want it
 * to be as tall as possible so screen height - margins would be best", and on width "same for width really"): the
 * board's DialogLayer over the whole window, the window's size less 24 px on every side, on the same record as the
 * board. Its content is the settings surface with its three parts (packages/scheduler-settings, `frame`): the heading,
 * the part that scrolls, the bar. Chrona Data Wrangler opens inside it.
 *
 * The X and Escape are the dialog's own: with unsaved changes they ask first, with none they close, and while a save
 * or an activation runs they do nothing (settingsLogic closeOf). Focus starts in the dialog, Tab stays inside, and
 * focus goes back to what opened it (the DialogLayer).
 */

/** The margin between the dialog and the window's edge, on every side. */
export const SETTINGS_DIALOG_MARGIN_PX = 24;

const useStyles = makeStyles({
  // The class is doubled so the size wins over the board stylesheet's own dialog width, whatever order the sheets load in.
  frame: {
    "&.chrona-sched__dialog": {
      position: "relative",
      display: "flex",
      flexDirection: "column",
      boxSizing: "border-box",
      // Sized from the viewport, so it follows the window; never measured from the form.
      width: `calc(100vw - ${2 * SETTINGS_DIALOG_MARGIN_PX}px)`,
      height: `calc(100vh - ${2 * SETTINGS_DIALOG_MARGIN_PX}px)`,
      maxWidth: "none",
      maxHeight: "none",
      overflow: "hidden",
    },
  },
  // The one X: in the title's row, inside the heading's own inset, as Fluent's dialog title places its action. After
  // the settings in the page, so Tab reaches the settings first.
  close: { position: "absolute", top: tokens.spacingVerticalXXL, right: tokens.spacingHorizontalXXL, zIndex: 11 },
  // With Chrona Data Wrangler open, level with its Back row.
  closeOnBack: { top: tokens.spacingVerticalS, right: tokens.spacingHorizontalM },
  ask: { "&.chrona-sched__dialog": { width: "400px" } },
  // Discard, the danger primary: Fluent's danger fill, which keeps white text readable in a dark host too (the board
  // stylesheet's own danger fill is a text colour there). The class is repeated so it wins over that stylesheet.
  discard: {
    "&.chrona-sched__dialog-danger-primary.chrona-sched__dialog-danger-primary": {
      backgroundColor: tokens.colorStatusDangerBackground3,
      borderTopColor: tokens.colorStatusDangerBackground3,
      borderRightColor: tokens.colorStatusDangerBackground3,
      borderBottomColor: tokens.colorStatusDangerBackground3,
      borderLeftColor: tokens.colorStatusDangerBackground3,
      color: tokens.colorNeutralForegroundOnBrand,
    },
  },
});

/**
 * Escape inside a pop-up of the settings that is drawn in the dialog's own tree (an info button's note) closes that
 * pop-up and nothing more: the key stops here, before the dialog's layer would take it as the dialog's own.
 */
function keepEscapeInPopup(keyEvent: React.KeyboardEvent<HTMLElement>): void {
  if (keyEvent.key === "Escape" && (keyEvent.target as HTMLElement).closest('[role="note"], [role="tooltip"], [role="listbox"], [role="menu"], .fui-PopoverSurface') !== null) {
    keyEvent.stopPropagation();
  }
}

const TAB_STOPS = 'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [href], [tabindex]:not([tabindex="-1"])';

/** The dialog's Tab stops in order, without the marker elements Fluent's focus manager puts around the section list. */
function tabStops(frame: HTMLElement): { readonly first: HTMLElement; readonly last: HTMLElement; readonly entry: HTMLElement; readonly list: Element | null } | undefined {
  const stops = Array.from(frame.querySelectorAll<HTMLElement>(TAB_STOPS)).filter((one) => one.getClientRects().length > 0 && !one.hasAttribute("data-tabster-dummy"));
  const first = stops[0];
  const last = stops[stops.length - 1];
  if (!first || !last) {
    return undefined;
  }
  // The section list is one stop, at its picked section.
  const list = first.closest('[role="tablist"]');
  return { entry: list?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]') ?? first, first, last, list };
}

/** Where Tab goes from a control at the dialog's edge: from the last to the first, and back from the first (any section of the list) to the last. */
function wrapFrom(frame: HTMLElement, from: HTMLElement, back: boolean | undefined): HTMLElement | undefined {
  const stops = tabStops(frame);
  if (!stops) {
    return undefined;
  }
  const atStart = from === stops.first || stops.list?.contains(from) === true;
  if (from === stops.last && back !== true) {
    return stops.entry;
  }
  return atStart && back !== false ? stops.last : undefined;
}

/**
 * Tab from the dialog's last control goes to its first, and Shift+Tab from the first to the last. The section list is
 * one stop whose items the arrow keys move between; Fluent's focus manager puts marker elements around it for that and
 * moves the focus itself, before the layer's own wrap sees the key (it compares the focused element), so the focus was
 * lost on the page for one press. The dialog wraps here by the key's own target, past those markers.
 */
function wrapTab(keyEvent: React.KeyboardEvent<HTMLElement>): void {
  if (keyEvent.key !== "Tab") {
    return;
  }
  const to = wrapFrom(keyEvent.currentTarget, keyEvent.target as HTMLElement, keyEvent.shiftKey);
  if (to) {
    keyEvent.preventDefault();
    to.focus();
  }
}

/**
 * A key the focus manager took for itself never reaches wrapTab (Shift+Tab on the section list): the focus then leaves
 * the dialog for the page behind it. When it lands there, the dialog takes it back, on the control at the other end
 * from the one it left. Focus inside another layer of Fluent's (a list, a note, the question over this dialog) is not
 * the page behind and is left alone.
 */
function useFocusKept(node: HTMLDivElement | null): void {
  React.useEffect(() => {
    const page = node?.ownerDocument;
    if (!node || !page) {
      return undefined;
    }
    let within: HTMLElement | null = null;
    const onIn = (focusEvent: FocusEvent): void => {
      const to = focusEvent.target as HTMLElement | null;
      if (!to || to === page.body) {
        return;
      }
      if (node.contains(to)) {
        if (!to.hasAttribute("data-tabster-dummy")) {
          within = to;
        }
        return;
      }
      if (to.closest("[data-portal-node]") !== null) {
        return;
      }
      // The dialog stands aside for a record's form the app shows: the focus belongs to that form.
      if (node.closest('[data-aside="true"]') !== null) {
        return;
      }
      const back = within?.isConnected ? wrapFrom(node, within, undefined) : undefined;
      (back ?? tabStops(node)?.entry)?.focus();
    };
    page.addEventListener("focusin", onIn);
    return () => page.removeEventListener("focusin", onIn);
  }, [node]);
}

/**
 * Open record on the setup page shows the record's form in the app's own dialog (Xrm.Navigation.navigateTo, target 2).
 * That dialog carries no layer of its own, so it opened under Scheduler settings, which is in Fluent's layer (Matt
 * 2026-12-09: "opening record is behind the settings popup!"). While a record is open the settings stand aside: the
 * dialog's layer is hidden, and so is each pop-up of the setup page that is open in Fluent's layer (the record dialog
 * of Review, whose footer has Open record). They come back, with the draft as it was, when the record closes or could
 * not be opened, and the focus goes back to the control that opened the record. Returns the host to give the settings, and whether a record is open.
 */
function useAsideForRecord(host: SettingsHost, node: HTMLDivElement | null): { readonly aside: boolean; readonly host: SettingsHost } {
  const [open, setOpen] = React.useState(0);
  const mounted = React.useRef(true);
  // The control that opened the record (Open record): a hidden control loses the focus, so it is given back.
  const openedFrom = React.useRef<HTMLElement | null>(null);
  React.useEffect(
    () => () => {
      mounted.current = false;
    },
    [],
  );
  const navigate = host.setup.navigateTo;
  const wrapped = React.useMemo<SettingsHost>(() => {
    if (!navigate) {
      return host;
    }
    const closed = (): void => {
      if (mounted.current) {
        setOpen((count) => count - 1);
      }
    };
    return {
      ...host,
      setup: {
        ...host.setup,
        navigateTo: (input, options) => {
          if (typeof document !== "undefined" && document.activeElement instanceof HTMLElement && document.activeElement !== document.body) {
            openedFrom.current = document.activeElement;
          }
          setOpen((count) => count + 1);
          let opened: unknown;
          try {
            opened = navigate(input, options);
          } catch (cause) {
            closed();
            throw cause;
          }
          // The call settles when the record's dialog closes; one that fails settles at once. The caller reads the same answer.
          Promise.resolve(opened).then(closed).catch(closed);
          return opened;
        },
      },
    };
  }, [host, navigate]);
  const aside = open > 0;
  React.useEffect(() => {
    const page = node?.ownerDocument;
    if (!aside || !node || !page) {
      return undefined;
    }
    // A pop-up the setup page drew in Fluent's layer carries the class of the Fluent provider it came from.
    const providers = new Set<string>();
    node.querySelectorAll(".fui-FluentProvider").forEach((provider) => provider.classList.forEach((name) => (/^fui-FluentProvider./.test(name) ? providers.add(name) : undefined)));
    const hidden: { readonly element: HTMLElement; readonly was: string }[] = [];
    page.querySelectorAll<HTMLElement>("body > [data-portal-node]").forEach((popup) => {
      if (!popup.contains(node) && Array.from(popup.classList).some((name) => providers.has(name))) {
        hidden.push({ element: popup, was: popup.style.visibility });
        popup.style.visibility = "hidden";
      }
    });
    return () => hidden.forEach(({ element, was }) => (element.style.visibility = was));
  }, [aside, node]);
  React.useEffect(() => {
    const from = openedFrom.current;
    if (aside || !from) {
      return;
    }
    openedFrom.current = null;
    // Shown again (the effect above has put the pop-ups back): the focus returns unless the app put it on a control of its own.
    const active = from.ownerDocument.activeElement;
    if (from.isConnected && (!active || active === from.ownerDocument.body)) {
      from.focus({ preventScroll: true });
    }
  }, [aside]);
  return { aside, host: wrapped };
}

/**
 * A pop-up of the settings, wherever Fluent draws it: an info note, a list, a menu, a dialog of the setup page. A
 * tooltip is none (the one of the board's gear can still show behind the dialog), and so is the board's own legend.
 */
const POPUPS = ".fui-PopoverSurface, .fui-Listbox, .fui-MenuPopover, .fui-DialogSurface";

/**
 * Whether a pop-up of the settings was open when Escape was last pressed. Escape closes that pop-up; the element that
 * held the focus goes with it, and the layer then reads a key with no focus as the dialog's own. The answer is taken
 * before any other listener hears the key, and holds until the next key.
 */
function useEscapeOfPopup(node: HTMLDivElement | null): React.MutableRefObject<boolean> {
  const open = React.useRef(false);
  React.useEffect(() => {
    const page = node?.ownerDocument;
    if (!page) {
      return undefined;
    }
    const onKey = (keyEvent: KeyboardEvent): void => {
      open.current = keyEvent.key === "Escape" && Array.from(page.querySelectorAll(POPUPS)).some((popup) => popup.getClientRects().length > 0);
    };
    page.addEventListener("keydown", onKey, true);
    return () => page.removeEventListener("keydown", onKey, true);
  }, [node]);
  return open;
}

export interface SettingsDialogProps {
  readonly host: SettingsHost;
  /** The board's theme variables and language, which a dialog outside the board's own tree carries itself. */
  readonly look: React.CSSProperties | undefined;
  readonly lang: string | undefined;
  /** Closes the dialog: nothing was unsaved, or the planner chose to discard it. */
  readonly onClose: () => void;
}

export function SettingsDialog(props: SettingsDialogProps): JSX.Element {
  const { onClose } = props;
  const words = props.host.words;
  const styles = useStyles();
  // What closing would drop and whether a save runs, as the settings last told it.
  const state = React.useRef<FrameState>({ busy: false, unsaved: false });
  const [asking, setAsking] = React.useState(false);
  // What the X shows: off while a save or an activation runs, and where it sits.
  const [shown, setShown] = React.useState<{ readonly busy: boolean; readonly setup: boolean }>({ busy: false, setup: false });
  // The dialog's element, once the layer has drawn it (the layer mounts through a portal, after this component).
  const [frameNode, setFrameNode] = React.useState<HTMLDivElement | null>(null);
  useFocusKept(frameNode);
  const { aside, host } = useAsideForRecord(props.host, frameNode);
  const popupAtEscape = useEscapeOfPopup(frameNode);
  const frame = React.useRef<SettingsFrame>({
    onState: (next) => {
      state.current = next;
      setShown((held) => (held.busy === next.busy && held.setup === (next.setup === true) ? held : { busy: next.busy, setup: next.setup === true }));
    },
  }).current;
  const askClose = React.useCallback((): void => {
    const answer = closeOf(state.current);
    if (answer === "close") {
      onClose();
    } else if (answer === "ask") {
      setAsking(true);
    }
  }, [onClose]);
  return (
    <React.Fragment>
      <DialogLayer
        aside={aside}
        onEscape={() => {
          // The record's form is open: the key is that form's.
          if (aside) {
            return;
          }
          // The key closed a pop-up of the settings: it was that pop-up's, not the dialog's.
          if (!popupAtEscape.current) {
            askClose();
          }
        }}
      >
        <div
          aria-label={words.title}
          aria-modal="true"
          className={mergeClasses("chrona-sched__dialog", styles.frame)}
          data-testid="scheduler-board-settings-dialog"
          lang={props.lang}
          onClick={(clickEvent) => clickEvent.stopPropagation()}
          ref={setFrameNode}
          onKeyDown={(keyEvent) => {
            keepEscapeInPopup(keyEvent);
            wrapTab(keyEvent);
          }}
          role="dialog"
          style={props.look}
        >
          <SchedulerSettings frame={frame} host={host} />
          <Button appearance="subtle" aria-label={words.close} className={mergeClasses(styles.close, shown.setup && styles.closeOnBack)} data-testid="scheduler-board-settings-close" disabled={shown.busy} icon={<Dismiss20Regular />} onClick={askClose} title={words.close} />
        </div>
      </DialogLayer>
      {asking ? (
        <DialogLayer onEscape={() => setAsking(false)}>
          <div
            aria-describedby="scheduler-board-settings-ask-body"
            aria-labelledby="scheduler-board-settings-ask-title"
            aria-modal="true"
            className={mergeClasses("chrona-sched__dialog", "chrona-sched__confirm-dialog", styles.ask)}
            data-testid="scheduler-board-settings-ask"
            lang={props.lang}
            onClick={(clickEvent) => clickEvent.stopPropagation()}
            role="alertdialog"
            style={props.look}
          >
            <div className="chrona-sched__dialog-header">
              <span className="chrona-sched__dialog-title" id="scheduler-board-settings-ask-title">
                {words.closeTitle}
              </span>
            </div>
            <p id="scheduler-board-settings-ask-body">{words.closeBody}</p>
            <div className="chrona-sched__dialog-actions">
              <button data-testid="scheduler-board-settings-ask-cancel" onClick={() => setAsking(false)} type="button">
                {words.cancel}
              </button>
              <button
                className={mergeClasses("chrona-sched__dialog-danger-primary", styles.discard)}
                data-testid="scheduler-board-settings-ask-discard"
                onClick={() => {
                  setAsking(false);
                  onClose();
                }}
                type="button"
              >
                {words.discardShort}
              </button>
            </div>
          </div>
        </DialogLayer>
      ) : null}
    </React.Fragment>
  );
}
