"use client";

import {
  unstable_computePressScale as computePressScale,
  unstable_PressScaleConfigProvider as PressScaleConfigProvider,
  type unstable_PressScaleOptions as PressScaleOptions,
} from "@seed-design/react";
import * as React from "react";
import { ActionButton } from "seed-design/ui/action-button";

const DEFAULT_OPTIONS = {
  depth: 2,
  widthDivisor: 3,
  minPerspective: 24,
} as const satisfies Required<PressScaleOptions>;

function useMeasuredSize() {
  const ref = React.useRef<HTMLButtonElement>(null);
  const [size, setSize] = React.useState({ width: 0, height: 0 });

  React.useEffect(() => {
    const element = ref.current;
    if (!element) return;

    const observer = new ResizeObserver(() => {
      setSize({ width: element.offsetWidth, height: element.offsetHeight });
    });
    observer.observe(element);

    return () => observer.disconnect();
  }, []);

  return [ref, size] as const;
}

interface SpecimenRowProps {
  label: string;
  size: "xsmall" | "small" | "medium" | "large";
  width?: number;
  options: Required<PressScaleOptions>;
  hold: boolean;
}

function SpecimenRow({ label, size, width, options, hold }: SpecimenRowProps) {
  const [ref, measured] = useMeasuredSize();

  const scale = computePressScale(measured, options);
  const perspective = Math.max(
    measured.height,
    measured.width / options.widthDivisor,
    options.minPerspective,
  );

  return (
    <tr className="border-b border-fd-border">
      <td className="py-3 pr-4">
        <ActionButton
          ref={ref}
          size={size}
          variant="neutralWeak"
          {...(width && { style: { width } })}
          {...(hold && { "data-active": "" })}
        >
          {label}
        </ActionButton>
      </td>
      <td className="py-3 px-2 text-right tabular-nums">
        {Math.round(measured.width)}×{Math.round(measured.height)}
      </td>
      <td className="py-3 px-2 text-right tabular-nums">{perspective.toFixed(1)}</td>
      <td className="py-3 px-2 text-right tabular-nums font-medium">{scale.toFixed(4)}</td>
      <td className="py-3 px-2 text-right tabular-nums">
        {(measured.height * (1 - scale)).toFixed(2)}px
      </td>
      <td className="py-3 pl-2 text-right tabular-nums">
        {(measured.width * (1 - scale)).toFixed(2)}px
      </td>
    </tr>
  );
}

interface ParamSliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit?: string;
  onChange: (value: number) => void;
}

function ParamSlider({ label, value, min, max, step, unit, onChange }: ParamSliderProps) {
  return (
    <label className="grid grid-cols-[7.5rem_1fr_4rem] items-center gap-3 text-sm">
      <span className="text-fd-muted-foreground">{label}</span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
      />
      <output className="text-right tabular-nums font-medium">
        {value}
        {unit}
      </output>
    </label>
  );
}

export function PressScalePlayground() {
  const [depth, setDepth] = React.useState<number>(DEFAULT_OPTIONS.depth);
  const [widthDivisor, setWidthDivisor] = React.useState<number>(DEFAULT_OPTIONS.widthDivisor);
  const [minPerspective, setMinPerspective] = React.useState<number>(
    DEFAULT_OPTIONS.minPerspective,
  );
  const [hold, setHold] = React.useState(false);

  const options = React.useMemo(
    () => ({ depth, widthDivisor, minPerspective }),
    [depth, widthDivisor, minPerspective],
  );

  return (
    <main className="mx-auto max-w-3xl px-5 py-10">
      <h1 className="text-2xl font-bold">Press Scale Playground</h1>
      <p className="mt-2 text-sm text-fd-muted-foreground">
        <code>--seed-pressed-scale</code>은 요소 크기에서{" "}
        <code>p = max(h, w / widthDivisor, minPerspective)</code>를 구한 뒤{" "}
        <code>scale = p / (p + depth)</code>로 계산된다. 버튼을 누르고 있거나 아래 고정 토글을 켜면
        적용된 모습을 볼 수 있다. OS의 모션 감소 설정이 켜져 있으면 scale이 1로 고정된다.
      </p>

      <section className="mt-8 flex flex-col gap-3">
        <ParamSlider
          label="depth"
          value={depth}
          min={0.5}
          max={12}
          step={0.5}
          unit="px"
          onChange={setDepth}
        />
        <ParamSlider
          label="widthDivisor"
          value={widthDivisor}
          min={1}
          max={8}
          step={1}
          onChange={setWidthDivisor}
        />
        <ParamSlider
          label="minPerspective"
          value={minPerspective}
          min={0}
          max={64}
          step={1}
          unit="px"
          onChange={setMinPerspective}
        />

        <div className="mt-2 flex items-center gap-4">
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={hold}
              onChange={(event) => setHold(event.target.checked)}
            />
            누른 상태 고정
          </label>
          <button
            type="button"
            className="text-sm text-fd-muted-foreground underline"
            onClick={() => {
              setDepth(DEFAULT_OPTIONS.depth);
              setWidthDivisor(DEFAULT_OPTIONS.widthDivisor);
              setMinPerspective(DEFAULT_OPTIONS.minPerspective);
            }}
          >
            기본값으로 초기화
          </button>
        </div>
      </section>

      <PressScaleConfigProvider value={options}>
        <table className="mt-8 w-full text-sm">
          <thead>
            <tr className="border-b border-fd-border text-fd-muted-foreground">
              <th className="py-2 pr-4 text-left font-medium">버튼</th>
              <th className="py-2 px-2 text-right font-medium">실측 w×h</th>
              <th className="py-2 px-2 text-right font-medium">p</th>
              <th className="py-2 px-2 text-right font-medium">scale</th>
              <th className="py-2 px-2 text-right font-medium">세로 축소</th>
              <th className="py-2 pl-2 text-right font-medium">가로 축소</th>
            </tr>
          </thead>
          <tbody>
            <SpecimenRow label="xsmall" size="xsmall" options={options} hold={hold} />
            <SpecimenRow label="small" size="small" options={options} hold={hold} />
            <SpecimenRow label="medium" size="medium" options={options} hold={hold} />
            <SpecimenRow label="large" size="large" options={options} hold={hold} />
            <SpecimenRow
              label="wide 320px"
              size="medium"
              width={320}
              options={options}
              hold={hold}
            />
          </tbody>
        </table>
      </PressScaleConfigProvider>
    </main>
  );
}
