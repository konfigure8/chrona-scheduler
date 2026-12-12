import * as React from "react";

export interface VerticalSplitterProps {
  readonly ariaLabel: string;
  readonly className?: string;
  /** Double-click restores this width (Bryntum convention). */
  readonly defaultValue: number;
  readonly max: number;
  readonly min: number;
  readonly onChange: (next: number) => void;
  readonly style?: React.CSSProperties;
  /** "horizontal": a bar between an upper and a lower part; it sizes a height, by the pointer's clientY and the up and down arrows. */
  readonly orientation?: "vertical" | "horizontal";
  /** Converts a pointer clientX (clientY when horizontal) into the proposed width (height). */
  readonly toWidth: (clientX: number) => number;
  readonly value: number;
}

const keyboardStepPx = 16;

/**
 * Accessible column-resize handle: pointer drag with capture, arrow
 * keys for keyboard users, double-click to reset. The host applies the
 * width live and owns persistence.
 */
export function VerticalSplitter(props: VerticalSplitterProps): JSX.Element {
  const { ariaLabel, defaultValue, max, min, onChange, toWidth, value } =
    props;
  const horizontal = props.orientation === "horizontal";
  const [dragging, setDragging] = React.useState(false);
  // How far the pointer's own width is from the value as the drag starts: the divider follows the pointer from where
  // it was taken, with no jump to the pointer's middle.
  const grab = React.useRef(0);

  const clamp = React.useCallback(
    (next: number): number => Math.min(max, Math.max(min, Math.round(next))),
    [max, min],
  );

  const handlePointerDown = (
    downEvent: React.PointerEvent<HTMLDivElement>,
  ): void => {
    if (downEvent.button !== 0) {
      return;
    }
    downEvent.preventDefault();
    downEvent.stopPropagation();
    downEvent.currentTarget.setPointerCapture(downEvent.pointerId);
    grab.current = toWidth(horizontal ? downEvent.clientY : downEvent.clientX) - value;
    setDragging(true);
  };

  const handlePointerMove = (
    moveEvent: React.PointerEvent<HTMLDivElement>,
  ): void => {
    if (!dragging) {
      return;
    }
    onChange(clamp(toWidth(horizontal ? moveEvent.clientY : moveEvent.clientX) - grab.current));
  };

  const endDrag = (upEvent: React.PointerEvent<HTMLDivElement>): void => {
    if (!dragging) {
      return;
    }
    setDragging(false);
    upEvent.currentTarget.releasePointerCapture(upEvent.pointerId);
  };

  const handleKeyDown = (
    keyEvent: React.KeyboardEvent<HTMLDivElement>,
  ): void => {
    const [less, more] = horizontal ? ["ArrowUp", "ArrowDown"] : ["ArrowLeft", "ArrowRight"];
    if (keyEvent.key === less || keyEvent.key === more) {
      keyEvent.preventDefault();
      const direction = keyEvent.key === more ? 1 : -1;
      onChange(clamp(value + direction * keyboardStepPx));
    }
    if (keyEvent.key === "Home") {
      keyEvent.preventDefault();
      onChange(clamp(defaultValue));
    }
  };

  return (
    <div
      aria-label={ariaLabel}
      aria-orientation={horizontal ? "horizontal" : "vertical"}
      aria-valuemax={max}
      aria-valuemin={min}
      aria-valuenow={value}
      className={[
        "chrona-sched__splitter",
        horizontal ? "chrona-sched__splitter--horizontal" : "",
        dragging ? "chrona-sched__splitter--active" : "",
        props.className ?? "",
      ]
        .filter(Boolean)
        .join(" ")}
      onDoubleClick={() => onChange(clamp(defaultValue))}
      onKeyDown={handleKeyDown}
      onPointerCancel={endDrag}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={endDrag}
      role="separator"
      style={props.style}
      tabIndex={0}
    />
  );
}
