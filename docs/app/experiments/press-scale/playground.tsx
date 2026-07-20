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

// Per-size pressed scale the stylesheet had before the runtime-computed value
// replaced it (xsmall $scale.s95, small/medium $scale.s97, large $scale.s98).
const LEGACY_PRESSED_SCALE = {
  xsmall: 0.95,
  small: 0.97,
  medium: 0.97,
  large: 0.98,
} as const satisfies Record<string, number>;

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

  if (widthTerm >= size.height && widthTerm >= options.minPerspective) return "width";
  if (options.minPerspective >= size.height && options.minPerspective > widthTerm) return "min";

  return "height";
}

const formatPx = (value: number) => (Number.isInteger(value) ? String(value) : value.toFixed(1));

// Sentence-form explanation of which max() term decided p for this specimen,
// rendered in a sub-row below the readout row.
function PerspectiveNote({
  measured,
  options,
}: {
  measured: { width: number; height: number };
  options: Required<PressScaleOptions>;
}) {
  const { depth, widthDivisor, minPerspective } = options;
  const widthTerm = measured.width / widthDivisor;
  const term = winningTerm(measured, options);

  if (term === "width")
    return (
      <>
        가로가 넓어서 너비를 widthDivisor로 나눈 값(w/{widthDivisor} = {formatPx(widthTerm)}px)이
        높이({formatPx(measured.height)}px)보다 크다. p가 그만큼 멀어져 축소율이 낮아지고, 가로
        축소량은 아무리 넓어도 약 {formatPx(widthDivisor * depth)}px(widthDivisor × depth)를 넘지
        않는다.
      </>
    );

  if (term === "min")
    return (
      <>
        높이({formatPx(measured.height)}px)도 w/{widthDivisor}({formatPx(widthTerm)}px)도 하한{" "}
        {formatPx(minPerspective)}px에 못 미쳐 p는 하한으로 고정됐다. 축소율이 이 설정의 최대치인{" "}
        {((100 * depth) / (minPerspective + depth)).toFixed(1)}%에 묶여, 작은 요소가 그보다 과하게
        쪼그라들지 않는다.
      </>
    );

  return (
    <>
      세 후보 중 높이({formatPx(measured.height)}px)가 가장 커서 그대로 p가 됐다 — w/
      {widthDivisor}는 {formatPx(widthTerm)}px, 하한은 {formatPx(minPerspective)}px. 시점 거리가
      높이와 같아 세로 축소량이 depth({formatPx(depth)}px) 근처로 유지되는, 크기 적응의 기본
      케이스다.
    </>
  );
}

interface ReadoutCellsProps {
  measured: { width: number; height: number };
  scale: number;
  /** Perspective distance; omitted for the fixed-scale comparison row. */
  perspective?: number;
}

function ReadoutCells({ measured, scale, perspective }: ReadoutCellsProps) {
  return (
    <>
      <td className="pt-3 px-2 text-right tabular-nums">
        {Math.round(measured.width)}×{Math.round(measured.height)}
      </td>
      <td className="pt-3 px-2 text-right tabular-nums">
        {perspective === undefined ? "—" : perspective.toFixed(1)}
      </td>
      <td className="pt-3 px-2 text-right tabular-nums font-medium">{scale.toFixed(4)}</td>
      <td className="pt-3 px-2 text-right tabular-nums">
        {(measured.height * (1 - scale)).toFixed(2)}px
      </td>
      <td className="pt-3 pl-2 text-right tabular-nums">
        {(measured.width * (1 - scale)).toFixed(2)}px
      </td>
    </>
  );
}

// Explanation sub-row paired with each readout row; carries the pair's bottom
// border so the two rows read as one group.
function NoteRow({ children }: { children: React.ReactNode }) {
  return (
    <tr className="border-b border-fd-border">
      <td colSpan={6} className="pt-1.5 pb-3 text-xs text-fd-muted-foreground">
        {children}
      </td>
    </tr>
  );
}

interface SpecimenRowProps {
  label: string;
  size: keyof typeof LEGACY_PRESSED_SCALE;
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

  const legacyScale = LEGACY_PRESSED_SCALE[size];

  return (
    <>
      <tr>
        <td className="pt-3 pr-4">
          <div className="flex flex-wrap items-center gap-2">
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
            {/* Legacy partner uses the raw recipe class so usePressScale
                doesn't overwrite the inline --seed-pressed-scale. */}
            <button
              type="button"
              className={actionButton({ variant: "neutralWeak", size })}
              style={
                {
                  ...(width && { width }),
                  ...(height && { height, minHeight: height }),
                  "--seed-pressed-scale": legacyScale,
                } as React.CSSProperties
              }
              {...(hold && { "data-active": "" })}
            >
              {legacyScale}
            </button>
          </div>
        </td>
        <ReadoutCells measured={measured} scale={scale} perspective={perspective} />
      </tr>
      <NoteRow>
        <PerspectiveNote measured={measured} options={options} /> 오른쪽 버튼은 기존 스타일시트가{" "}
        {size}에 고정하던 scale({legacyScale}) 그대로다 — 이 크기에선 세로{" "}
        {(measured.height * (1 - legacyScale)).toFixed(2)}px, 가로{" "}
        {(measured.width * (1 - legacyScale)).toFixed(2)}px 줄어든다.
      </NoteRow>
    </>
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
    <>
      <tr>
        <td className="pt-3 pr-4">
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
        <ReadoutCells measured={measured} scale={scale} perspective={perspective} />
      </tr>
      <NoteRow>
        <PerspectiveNote measured={measured} options={options} />
      </NoteRow>
    </>
  );
}

interface ParamSliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit?: string;
  description?: React.ReactNode;
  onChange: (value: number) => void;
}

function ParamSlider({
  label,
  value,
  min,
  max,
  step,
  unit,
  description,
  onChange,
}: ParamSliderProps) {
  return (
    <div className="grid grid-cols-[7.5rem_1fr_4rem] items-center gap-x-3 gap-y-1.5 text-sm">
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
      {description && <p className="col-span-3 text-xs text-fd-muted-foreground">{description}</p>}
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
        적용된 모습을 볼 수 있다. 각 행의 왼쪽 버튼은 계산된 scale을, 오른쪽 버튼은 예전
        스타일시트가 그 size에 고정하던 scale(xsmall 0.95, small/medium 0.97, large 0.98)을 쓰므로
        같이 눌러서 직접 비교할 수 있다. OS의 모션 감소 설정이 켜져 있으면 scale이 1로 고정된다.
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
          description={
            <>
              눌렀을 때 요소가 화면 안쪽으로 밀려 들어가는 깊이이자, 절대 축소량(px)의 목표값이다.
              p가 높이에서 결정되는 동안 세로 축소량은 요소 크기와 무관하게 이 값에 수렴해서, 기본값
              2면 32px 버튼이든 48px 버튼이든 세로로 약 1.9px씩 줄어든다. 비율로 보면 큰 요소일수록
              1에 가깝다. 값을 키우면 모든 크기에서 그만큼 더 깊게 눌린다.
            </>
          }
        />
        <ParamSlider
          label="widthDivisor"
          value={widthDivisor}
          min={1}
          max={8}
          step={1}
          onChange={setWidthDivisor}
          description={
            <>
              가로로 긴 요소의 가로 축소량 상한을 정한다. p 후보에 <code>w / widthDivisor</code>를
              넣어 넓은 요소일수록 시점을 멀리 잡는데, 이 항이 이기면 가로 축소량이 약{" "}
              <code>widthDivisor × depth</code>px에서 캡된다 — 기본값 기준 6px. 이 항이 없으면 320px
              와이드 버튼은 세로 기준 축소율이 가로에도 그대로 적용되어 가로로 17px 넘게 줄어든다.
              대신 이 항이 이기는 요소는 세로 축소가 depth보다 작아져 전체적으로 더 절제되게 눌린다.
            </>
          }
        />
        <ParamSlider
          label="minPerspective"
          value={minPerspective}
          min={0}
          max={64}
          step={1}
          unit="px"
          onChange={setMinPerspective}
          description={
            <>
              p의 하한. depth와 widthDivisor가 절대량(px)을 다룬다면 이건 비율 안전장치다 — 아무리
              작은 요소도 축소율이 <code>depth / (minPerspective + depth)</code>를 넘지 못한다.
              기본값 기준 약 7.7%. 하한이 없으면 높이 10px 요소는 17% 넘게 줄어든다. Checkmark
              20×20처럼 작은 요소에서 이 하한이 이긴다.
            </>
          }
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
          </tbody>
        </table>
      </PressScaleConfigProvider>

      <p className="mt-3 text-xs text-fd-muted-foreground">
        Checkmark medium(20×20)은 실존 인터랙션 요소 중 최소급 크기 — 기본값에서 이미
        minPerspective(24) 하한이 적용된다. checkmark recipe엔 아직 scale 소비 규칙이 없어 이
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
