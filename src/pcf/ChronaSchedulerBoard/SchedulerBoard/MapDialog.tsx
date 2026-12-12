import * as React from "react";

import { makeStyles, mergeClasses, Portal } from "@fluentui/react-components";
import { DialogLayer, type FullScreenControl, FullScreenProvider, useFullScreen } from "@chrona/scheduler-ui";

import { SETTINGS_DIALOG_MARGIN_PX } from "./SettingsDialog";

/*
 * The map's two places (Matt 2026-11-25: "yes fill the whole window"; "the map to fully expand like the settings
 * popup"): beside the board, and expanded as the board's own dialog, over the whole window less 24 px on every side,
 * above the app's bars, as Scheduler settings opens (SettingsDialog.tsx; the fluent2-design skill's Dialog pattern).
 *
 * One panel, never two: the panel is drawn once, into an element of its own, and that element is moved between the
 * board's slot and the dialog. The map keeps its centre, its zoom, its focus and what is selected across the move,
 * and its tiles are not read again. Escape and the panel's own Restore close the dialog; focus goes back to what
 * opened it, the panel's Expand button (the DialogLayer).
 *
 * The panel is drawn beside the layer in React's tree, so it does not read the layer's own full screen state. With the
 * board in full screen the layer keeps a node of its own for Fluent's pop-ups, over the dialog; the panel is given
 * that state while it is in the dialog (LayerFullScreen), or its tooltips, lists and calendar would open in the
 * board's node, behind the dialog.
 */

/** Inside the layer: hands the layer's full screen state (its own pop-up node) to the dialog. */
function LayerFullScreen(props: { readonly onState: (state: FullScreenControl | undefined) => void }): null {
  const state = useFullScreen();
  const { onState } = props;
  React.useLayoutEffect(() => {
    onState(state);
    return () => onState(undefined);
  }, [onState, state]);
  return null;
}

const useStyles = makeStyles({
  // The slot and the moved element take no box: the panel lays out as a child of the
  // board's slot, or of the dialog, as if they were not there.
  slot: { display: "contents" },
  host: { display: "contents" },
  // The class is doubled so the size wins over the board stylesheet's own dialog width, whatever order the sheets load in.
  frame: {
    "&.chrona-sched__dialog": {
      boxSizing: "border-box",
      display: "flex",
      flexDirection: "column",
      height: `calc(100vh - ${2 * SETTINGS_DIALOG_MARGIN_PX}px)`,
      maxHeight: "none",
      maxWidth: "none",
      overflow: "hidden",
      // The panel is the dialog's whole content and carries its own header: no inset around it.
      paddingBlock: 0,
      paddingInline: 0,
      width: `calc(100vw - ${2 * SETTINGS_DIALOG_MARGIN_PX}px)`,
    },
  },
});

export interface MapDialogProps {
  readonly expanded: boolean;
  /** Escape in the dialog: the map goes back beside the board. */
  readonly onRestore: () => void;
  /** The dialog's name: the map's. */
  readonly label: string;
  /** The board's theme variables and language, which a dialog outside the board's own tree carries itself. */
  readonly look: React.CSSProperties | undefined;
  readonly lang: string | undefined;
  readonly children: React.ReactNode;
}

export function MapDialog(props: MapDialogProps): JSX.Element {
  const { expanded } = props;
  const styles = useStyles();
  const [slot, setSlot] = React.useState<HTMLDivElement | null>(null);
  const [frame, setFrame] = React.useState<HTMLDivElement | null>(null);
  const [host, setHost] = React.useState<HTMLDivElement | null>(null);
  const boardFullScreen = useFullScreen();
  const [layerFullScreen, setLayerFullScreen] = React.useState<FullScreenControl | undefined>(undefined);
  // The panel's own element, made once in the board's document.
  React.useLayoutEffect(() => {
    if (slot && !host) {
      const made = slot.ownerDocument.createElement("div");
      made.className = styles.host;
      made.setAttribute("data-map-host", "");
      setHost(made);
    }
  }, [host, slot, styles.host]);
  // Where it is: in the dialog while expanded, else in the board's slot.
  React.useLayoutEffect(() => {
    const target = expanded ? frame : slot;
    if (host && target && host.parentElement !== target) {
      const moved = host.parentElement !== null;
      const back = !expanded && moved;
      target.appendChild(host);
      if (expanded && moved) {
        // The move took the focus off the button that opened the dialog: it starts on that button, now Restore, inside the dialog.
        host.querySelector<HTMLElement>('[data-testid="scheduler-board-map-expand"]')?.focus({ preventScroll: true });
      }
      if (back) {
        // The dialog gave the focus back to what opened it while the panel was on its way: the panel's Expand button
        // takes it once it is in the page again.
        host.querySelector<HTMLElement>('[data-testid="scheduler-board-map-expand"]')?.focus({ preventScroll: true });
      }
    }
  }, [expanded, frame, host, slot]);
  React.useEffect(
    () => () => {
      host?.remove();
    },
    [host],
  );
  // Tab stays inside the dialog: the panel is not a child of the layer in React's tree, so the layer's own wrap does
  // not hear its keys. From the last control Tab goes to the first, and Shift+Tab from the first to the last.
  React.useEffect(() => {
    if (!expanded || !host) {
      return undefined;
    }
    const onKey = (keyEvent: KeyboardEvent): void => {
      if (keyEvent.key !== "Tab") {
        return;
      }
      const items = Array.from(host.querySelectorAll<HTMLElement>('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')).filter((one) => !one.hasAttribute("disabled") && one.getClientRects().length > 0);
      const first = items[0];
      const last = items[items.length - 1];
      const at = host.ownerDocument.activeElement;
      if (first && last && (keyEvent.shiftKey ? at === first : at === last)) {
        keyEvent.preventDefault();
        (keyEvent.shiftKey ? last : first).focus();
        return;
      }
      // A control the list above does not know as the last one (the map's own): where the key takes the focus out of
      // the panel, it comes back to the panel's other end.
      const back = keyEvent.shiftKey ? last : first;
      host.ownerDocument.defaultView?.setTimeout(() => {
        if (host.isConnected && !host.contains(host.ownerDocument.activeElement)) {
          back?.focus();
        }
      }, 0);
    };
    host.addEventListener("keydown", onKey);
    return () => host.removeEventListener("keydown", onKey);
  }, [expanded, host]);
  // An Escape pressed in a pop-up of the panel (the day's calendar, the routes list) closes that pop-up. The pop-up is
  // gone by the time the layer hears the key with no control in focus, and it would close the dialog too: the key is
  // marked where it starts, and the layer's Escape is not taken for it.
  const popupEscape = React.useRef(false);
  React.useEffect(() => {
    if (!expanded || !host) {
      return undefined;
    }
    const doc = host.ownerDocument;
    const onKey = (keyEvent: KeyboardEvent): void => {
      if (keyEvent.key === "Escape") {
        const from = keyEvent.target as Node | null;
        popupEscape.current = from !== null && from !== doc.body && from !== doc.documentElement && !host.contains(from) && host.parentElement !== from;
      }
    };
    doc.addEventListener("keydown", onKey, true);
    return () => doc.removeEventListener("keydown", onKey, true);
  }, [expanded, host]);
  const onRestore = props.onRestore;
  const onLayerEscape = React.useCallback((): void => {
    if (popupEscape.current) {
      popupEscape.current = false;
      return;
    }
    onRestore();
  }, [onRestore]);
  return (
    <React.Fragment>
      <div className={styles.slot} data-map-slot={expanded ? "empty" : "panel"} ref={setSlot} />
      {expanded ? (
        <DialogLayer onEscape={onLayerEscape}>
          <div
            aria-label={props.label}
            aria-modal="true"
            className={mergeClasses("chrona-sched__dialog", styles.frame)}
            data-testid="scheduler-board-map-dialog"
            lang={props.lang}
            onClick={(clickEvent) => clickEvent.stopPropagation()}
            ref={setFrame}
            role="dialog"
            style={props.look}
          />
          <LayerFullScreen onState={setLayerFullScreen} />
        </DialogLayer>
      ) : null}
      {host ? (
        <Portal mountNode={host}>
          <FullScreenProvider value={expanded && layerFullScreen ? layerFullScreen : boardFullScreen}>{props.children}</FullScreenProvider>
        </Portal>
      ) : null}
    </React.Fragment>
  );
}
