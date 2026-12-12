/**
 * The two waits of the board's hover cards, in one place, so their order can be tested without a browser
 * (tests/hoverWaits.spec.ts):
 *
 * - `open`: a card opens a moment after the pointer or the focus comes onto its item. One card waits to open at a
 *   time: a second `open` replaces the first.
 * - `leave`: a card that holds something to click (a mark's action, a pencil, a link, a resource's Try again) stays a
 *   moment after the pointer leaves its item, so the pointer can reach it. A card that was about to open for what
 *   the pointer just left does not open. When the moment ends the open card closes, and nothing else: a card that
 *   began to wait for the next item within that moment still opens. (Before S12h the end of this wait also cancelled
 *   that card, so the next item's card did not open.)
 *
 * No React and no DOM: the clock is the caller's, the browser's by default.
 */
export interface HoverClock {
  readonly set: (run: () => void, ms: number) => unknown;
  readonly clear: (handle: unknown) => void;
}

const browserClock: HoverClock = {
  clear: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
  set: (run, ms) => setTimeout(run, ms),
};

export class HoverWaits {
  private opening: unknown = null;
  private closing: unknown = null;

  public constructor(private readonly clock: HoverClock = browserClock) {}

  /** A card opens after `ms`; a card that was waiting to open does not. */
  public open(run: () => void, ms: number): void {
    this.cancelOpen();
    this.opening = this.clock.set(() => {
      this.opening = null;
      run();
    }, ms);
  }

  /** The card that was waiting to open does not open. */
  public cancelOpen(): void {
    if (this.opening !== null) {
      this.clock.clear(this.opening);
      this.opening = null;
    }
  }

  /**
   * The pointer left the item of an open card that holds something to click: the card that was about to open does
   * not, and the open card closes after `ms` unless `keep` is called first. A wait that already runs is not started
   * again. Its end closes the open card alone: a card that began to wait to open since then is left to open.
   */
  public leave(close: () => void, ms: number): void {
    this.cancelOpen();
    if (this.closing === null) {
      this.closing = this.clock.set(() => {
        this.closing = null;
        close();
      }, ms);
    }
  }

  /** The open card stays: the pointer reached it, or another card took its place. */
  public keep(): void {
    if (this.closing !== null) {
      this.clock.clear(this.closing);
      this.closing = null;
    }
  }

  /** Both waits end with nothing done: the caller closes the cards itself. */
  public clear(): void {
    this.cancelOpen();
    this.keep();
  }
}
