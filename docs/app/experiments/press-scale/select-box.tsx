"use client";

import { CheckSelectBox as SeedCheckSelectBox, PrefixIcon } from "@seed-design/react";
import * as React from "react";

// Duplicated from docs/registry/react/ui/select-box.tsx (CheckSelectBox) with
// one structural change: an extra wrapper around Trigger + Footer so press
// scale can target the combined area instead of the root. The root keeps the
// card visuals (border ring, background); only the wrapper scales.
export interface ScaleAreaCheckSelectBoxProps
  extends Omit<SeedCheckSelectBox.RootProps, "children"> {
  label: React.ReactNode;
  description?: React.ReactNode;

  prefixIcon?: React.ReactNode;
  suffix?: React.ReactNode;
  footer?: React.ReactNode;

  inputProps?: React.InputHTMLAttributes<HTMLInputElement>;
  rootRef?: React.Ref<HTMLLabelElement>;

  /** The Trigger + Footer wrapper — the scale target. */
  scaleAreaRef?: React.Ref<HTMLDivElement>;
  scaleAreaProps?: React.HTMLAttributes<HTMLDivElement>;
}

export const ScaleAreaCheckSelectBox = React.forwardRef<
  HTMLInputElement,
  ScaleAreaCheckSelectBoxProps
>(
  (
    {
      label,
      description,
      prefixIcon,
      suffix,
      inputProps,
      rootRef,
      footer,
      scaleAreaRef,
      scaleAreaProps,
      ...otherProps
    },
    ref,
  ) => {
    return (
      <SeedCheckSelectBox.Root ref={rootRef} {...otherProps}>
        <div
          ref={scaleAreaRef}
          {...scaleAreaProps}
          style={{
            display: "flex",
            flexDirection: "column",
            flexGrow: 1,
            ...scaleAreaProps?.style,
          }}
        >
          <SeedCheckSelectBox.Trigger>
            <SeedCheckSelectBox.HiddenInput ref={ref} {...inputProps} />
            <SeedCheckSelectBox.Content>
              {prefixIcon && <PrefixIcon svg={prefixIcon} />}
              <SeedCheckSelectBox.Body>
                <SeedCheckSelectBox.Label>{label}</SeedCheckSelectBox.Label>
                {description && (
                  <SeedCheckSelectBox.Description>{description}</SeedCheckSelectBox.Description>
                )}
              </SeedCheckSelectBox.Body>
            </SeedCheckSelectBox.Content>
            {suffix}
          </SeedCheckSelectBox.Trigger>
          {footer && <SeedCheckSelectBox.Footer>{footer}</SeedCheckSelectBox.Footer>}
        </div>
      </SeedCheckSelectBox.Root>
    );
  },
);
ScaleAreaCheckSelectBox.displayName = "ScaleAreaCheckSelectBox";
