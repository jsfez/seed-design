import * as React from "react";

export interface PressScaleOptions {
  /**
   * How deep the element is visually "pushed in", in pixels.
   * The dimension that determines the perspective shrinks by exactly this many pixels.
   * @default 2
   */
  depth?: number;

  /**
   * Divisor applied to width when deriving the perspective distance.
   * Caps the horizontal shrink of wide elements at exactly `widthDivisor * depth` pixels.
   * @default 3
   */
  widthDivisor?: number;

  /**
   * Lower bound of the perspective distance, in pixels.
   * Prevents very small elements from shrinking more than `depth / minPerspective`.
   * @default 24
   */
  minPerspective?: number;
}

/**
 * Computes the pressed scale ratio for an element of the given size.
 *
 * Model: with `p = max(height, width / widthDivisor, minPerspective)`, the
 * element scales by `(p - depth) / p` — equivalent to CSS
 * `perspective(p - depth) translateZ(-depth)` but applied as a plain `scale`
 * value. First-order variant of react-spectrum S2's `p / (p + depth)`, chosen
 * so the pressed size lands exactly `depth`px smaller along the dimension that
 * decided `p`. Clamped at 0 for degenerate `p <= depth`.
 */
export function computePressScale(
  size: { width: number; height: number },
  options?: PressScaleOptions,
): number {
  const { depth = 2, widthDivisor = 3, minPerspective = 24 } = options ?? {};

  const perspective = Math.max(size.height, size.width / widthDivisor, minPerspective);
  return Math.max(0, (perspective - depth) / perspective);
}

const PressScaleConfigContext = React.createContext<PressScaleOptions | null>(null);

/**
 * Overrides the parameters used by `usePressScale` for descendant components.
 * Experimental — exists primarily for the docs playground.
 */
export const PressScaleConfigProvider = PressScaleConfigContext.Provider;

/**
 * Keeps `--seed-pressed-scale` on the element in sync with its layout size.
 * The value is only consumed by the recipe's `:active` rule, so no press
 * tracking is needed here, and keyboard-initiated `:active` is covered as well.
 */
export function usePressScale(ref: React.RefObject<HTMLElement | null>) {
  const options = React.useContext(PressScaleConfigContext);

  React.useEffect(() => {
    const element = ref.current;
    if (!element) return;

    const observer = new ResizeObserver(() => {
      // offsetWidth/offsetHeight are layout sizes, unaffected by the scale transform itself.
      const scale = computePressScale(
        { width: element.offsetWidth, height: element.offsetHeight },
        options ?? undefined,
      );
      element.style.setProperty("--seed-pressed-scale", String(scale));
    });
    observer.observe(element);

    return () => {
      observer.disconnect();
      element.style.removeProperty("--seed-pressed-scale");
    };
  }, [ref, options]);
}
