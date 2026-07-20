"use client";

import { actionButton } from "@seed-design/css/recipes/action-button";
import { checkmark } from "@seed-design/css/recipes/checkmark";
import {
  unstable_computePressScale as computePressScale,
  unstable_PressScaleConfigProvider as PressScaleConfigProvider,
  type unstable_PressScaleOptions as PressScaleOptions,
} from "@seed-design/react";
import * as React from "react";
import { ActionButton } from "seed-design/ui/action-button";
import { Slider } from "seed-design/ui/slider";

const DEFAULT_OPTIONS = {
  depth: 2,
  widthDivisor: 3,
  minPerspective: 24,
} as const satisfies Required<PressScaleOptions>;

const DEFAULT_CUSTOM_SIZE = { width: 120, height: 32 } as const;

const FIXED_COMPARISON_SCALE = 0.95;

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

function winningTerm(
  size: { width: number; height: number },
  options: Required<PressScaleOptions>,
) {
  const widthTerm = size.width / options.widthDivisor;

  if (widthTerm >= size.height && widthTerm >= options.minPerspective)
    return `w÷${options.widthDivisor}`;
  if (options.minPerspective >= size.height && options.minPerspective > widthTerm) return "min";

  return "h";
}

interface ReadoutCellsProps {
  measured: { width: number; height: number };
  scale: number;
  /** Perspective distance; omitted for the fixed-scale comparison row. */
  perspective?: number;
  /** Which max() term decided the perspective. */
  term?: string;
}

function ReadoutCells({ measured, scale, perspective, term }: ReadoutCellsProps) {
  return (
    <>
      <td className="py-3 px-2 text-right tabular-nums">
        {Math.round(measured.width)}×{Math.round(measured.height)}
      </td>
      <td className="py-3 px-2 text-right tabular-nums">
        {perspective === undefined ? (
          "—"
        ) : (
          <>
            {perspective.toFixed(1)}
            {term && <span className="text-fd-muted-foreground text-xs"> ←{term}</span>}
          </>
        )}
      </td>
      <td className="py-3 px-2 text-right tabular-nums font-medium">{scale.toFixed(4)}</td>
      <td className="py-3 px-2 text-right tabular-nums">
        {(measured.height * (1 - scale)).toFixed(2)}px
      </td>
      <td className="py-3 pl-2 text-right tabular-nums">
        {(measured.width * (1 - scale)).toFixed(2)}px
      </td>
    </>
  );
}

interface SpecimenRowProps {
  label: string;
  size: "xsmall" | "small" | "medium" | "large";
  width?: number;
  height?: number;
  options: Required<PressScaleOptions>;
  hold: boolean;
}

function SpecimenRow({ label, size, width, height, options, hold }: SpecimenRowProps) {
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
          style={{
            ...(width && { width }),
            ...(height && { height, minHeight: height }),
          }}
          {...(hold && { "data-active": "" })}
        >
          {label}
        </ActionButton>
      </td>
      <ReadoutCells
        measured={measured}
        scale={scale}
        perspective={perspective}
        term={winningTerm(measured, options)}
      />
    </tr>
  );
}

const checkmarkClassName = checkmark({}).root;

// Real Checkmark (medium, 20×20) styling via its recipe class — small enough
// that the minPerspective floor wins at default settings. The checkmark recipe
// does not consume --seed-pressed-scale yet, so this page reproduces the exact
// action-button rule locally (.press-scale-specimen) and supplies the computed
// value inline instead of via usePressScale.
function CheckmarkSpecimenRow({
  options,
  hold,
}: {
  options: Required<PressScaleOptions>;
  hold: boolean;
}) {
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
        <div className="flex items-center gap-2">
          <button
            ref={ref}
            type="button"
            aria-label="checkmark"
            className={`${checkmarkClassName} press-scale-specimen`}
            style={{ "--seed-pressed-scale": scale } as React.CSSProperties}
            {...(hold && { "data-active": "" })}
          />
          <span className="text-xs text-fd-muted-foreground">Checkmark medium 20×20</span>
        </div>
      </td>
      <ReadoutCells
        measured={measured}
        scale={scale}
        perspective={perspective}
        term={winningTerm(measured, options)}
      />
    </tr>
  );
}

interface FixedScaleRowProps {
  width: number;
  height: number;
  hold: boolean;
}

// Comparison specimen: no usePressScale — the recipe just consumes whatever
// --seed-pressed-scale it finds, so a fixed ratio can be supplied inline.
function FixedScaleRow({ width, height, hold }: FixedScaleRowProps) {
  const [ref, measured] = useMeasuredSize();

  return (
    <tr className="border-b border-fd-border">
      <td className="py-3 pr-4">
        <button
          ref={ref}
          type="button"
          className={actionButton({ variant: "neutralWeak", size: "medium" })}
          style={
            {
              width,
              height,
              minHeight: height,
              "--seed-pressed-scale": FIXED_COMPARISON_SCALE,
            } as React.CSSProperties
          }
          {...(hold && { "data-active": "" })}
        >
          scale(0.95)
        </button>
      </td>
      <ReadoutCells measured={measured} scale={FIXED_COMPARISON_SCALE} />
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
    <div className="grid grid-cols-[7.5rem_1fr_4rem] items-center gap-3 text-sm">
      <span className="text-fd-muted-foreground">{label}</span>
      <Slider
        min={min}
        max={max}
        step={step}
        values={[value]}
        onValuesChange={(values) => onChange(values[0] ?? min)}
        getAriaLabel={() => label}
        hideValueIndicator
      />
      <output className="text-right tabular-nums font-medium">
        {value}
        {unit}
      </output>
    </div>
  );
}

export function PressScalePlayground() {
  const [depth, setDepth] = React.useState<number>(DEFAULT_OPTIONS.depth);
  const [widthDivisor, setWidthDivisor] = React.useState<number>(DEFAULT_OPTIONS.widthDivisor);
  const [minPerspective, setMinPerspective] = React.useState<number>(
    DEFAULT_OPTIONS.minPerspective,
  );
  const [customWidth, setCustomWidth] = React.useState<number>(DEFAULT_CUSTOM_SIZE.width);
  const [customHeight, setCustomHeight] = React.useState<number>(DEFAULT_CUSTOM_SIZE.height);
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
        적용된 모습을 볼 수 있다. custom 행과 <code>scale(0.95)</code> 행은 같은 크기라서 크기
        적응형과 고정 비율의 차이를 나란히 비교할 수 있다. OS의 모션 감소 설정이 켜져 있으면 scale이
        1로 고정된다.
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
        <ParamSlider
          label="custom 너비"
          value={customWidth}
          min={16}
          max={480}
          step={1}
          unit="px"
          onChange={setCustomWidth}
        />
        <ParamSlider
          label="custom 높이"
          value={customHeight}
          min={12}
          max={120}
          step={1}
          unit="px"
          onChange={setCustomHeight}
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
              setCustomWidth(DEFAULT_CUSTOM_SIZE.width);
              setCustomHeight(DEFAULT_CUSTOM_SIZE.height);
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
            <CheckmarkSpecimenRow options={options} hold={hold} />
            <SpecimenRow
              label="custom"
              size="medium"
              width={customWidth}
              height={customHeight}
              options={options}
              hold={hold}
            />
            <FixedScaleRow width={customWidth} height={customHeight} hold={hold} />
          </tbody>
        </table>
      </PressScaleConfigProvider>

      <p className="mt-3 text-xs text-fd-muted-foreground">
        Checkmark medium(20×20)은 실존 인터랙션 요소 중 최소급 크기 — 기본값에서 이미
        minPerspective(24)가 이겨 ←min이 표시된다. checkmark recipe엔 아직 scale 소비 규칙이 없어 이
        페이지에서 action-button과 동일한 규칙을 재현해 적용했다.
      </p>

      {/* Same consumption rules as the action-button recipe, reproduced for
          specimens whose recipe does not consume --seed-pressed-scale yet. */}
      <style>{`
        .press-scale-specimen {
          scale: 1;
          transition: scale var(--seed-duration-pressed-scale) var(--seed-timing-function-pressed-scale);
        }
        .press-scale-specimen:is(:active, [data-active]) {
          scale: var(--seed-pressed-scale, 1);
        }
        @media (prefers-reduced-motion: reduce) {
          .press-scale-specimen:is(:active, [data-active]) {
            scale: 1;
          }
        }
      `}</style>
    </main>
  );
}
