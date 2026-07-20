import * as React from "react";

export interface PressScaleOptions {
  /**
   * How deep the element is visually "pushed in", in pixels.
   * The absolute shrink amount stays close to this value regardless of element size.
   * @default 2
   */
  depth?: number;

  /**
   * Divisor applied to width when deriving the perspective distance.
   * Caps the horizontal shrink of wide elements at roughly `widthDivisor * depth` pixels.
   * @default 3
   */
  widthDivisor?: number;

  /**
   * Lower bound of the perspective distance, in pixels.
   * Prevents very small elements from shrinking more than `depth / (minPerspective + depth)`.
   * @default 24
   */
  minPerspective?: number;
}

/**
 * Computes the pressed scale ratio for an element of the given size.
 *
 * Model: the element is pushed `depth`px away from a viewer at distance
 * `p = max(height, width / widthDivisor, minPerspective)`, which projects to a
 * uniform `scale = p / (p + depth)` — equivalent to CSS
 * `perspective(p) translateZ(-depth)` but applied as a plain `scale` value.
 * Adapted from react-spectrum S2's pressScale.
 */
export function computePressScale(
  size: { width: number; height: number },
  options?: PressScaleOptions,
): number {
  const { depth = 2, widthDivisor = 3, minPerspective = 24 } = options ?? {};

  const perspective = Math.max(size.height, size.width / widthDivisor, minPerspective);
  return perspective / (perspective + depth);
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
