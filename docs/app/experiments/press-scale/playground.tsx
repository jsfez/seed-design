"use client";

import { actionButton, actionButtonVariantMap } from "@seed-design/css/recipes/action-button";
import { checkmark } from "@seed-design/css/recipes/checkmark";
import {
  Box,
  Text,
  unstable_computePressScale as computePressScale,
  unstable_PressScaleConfigProvider as PressScaleConfigProvider,
  type unstable_PressScaleOptions as PressScaleOptions,
} from "@seed-design/react";
import * as React from "react";
import { ActionButton } from "seed-design/ui/action-button";
import { RadioGroup, RadioGroupItem } from "seed-design/ui/radio-group";
import { CheckSelectBoxCheckmark, CheckSelectBoxGroup } from "seed-design/ui/select-box";
import { ScaleAreaCheckSelectBox } from "./select-box";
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

const VARIANTS = actionButtonVariantMap.variant;
type Variant = (typeof VARIANTS)[number];

// Static comparison ratio for the SelectBox rows — the legacy small/medium value.
const SELECT_BOX_STATIC_SCALE = 0.97;

function useMeasuredSize<T extends HTMLElement = HTMLButtonElement>() {
  const ref = React.useRef<T>(null);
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

// One hue per p candidate, threaded through the header legend, the slider
// dots, and the per-row race chips so the mapping is learned once.
const CANDIDATE_TONES = {
  height: "border-sky-500/60 bg-sky-500/10 text-sky-700 dark:text-sky-300",
  width: "border-amber-500/60 bg-amber-500/10 text-amber-700 dark:text-amber-300",
  min: "border-rose-500/60 bg-rose-500/10 text-rose-700 dark:text-rose-300",
} as const satisfies Record<ReturnType<typeof winningTerm>, string>;

function Chip({
  tone,
  active,
  children,
}: {
  tone: keyof typeof CANDIDATE_TONES;
  active: boolean;
  children: React.ReactNode;
}) {
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-md border px-1.5 py-0.5 tabular-nums ${
        active ? CANDIDATE_TONES[tone] : "border-fd-border text-fd-muted-foreground/70"
      }`}
    >
      {children}
    </span>
  );
}

// The max() race, live: three p candidates as chips with the winner lit,
// followed by what that winner means for this element right now.
function CandidateRace({
  label,
  measured,
  options,
  legacyScale,
}: {
  label?: string;
  measured: { width: number; height: number };
  options: Required<PressScaleOptions>;
  legacyScale?: number;
}) {
  const { depth, widthDivisor, minPerspective } = options;
  const widthTerm = measured.width / widthDivisor;
  const term = winningTerm(measured, options);
  const perspective = Math.max(measured.height, widthTerm, minPerspective);

  const consequence = {
    height: `높이 기준 — 세로 축소 = ${formatPx(depth)}px`,
    width: `너비 기준 — 가로 축소 = ${formatPx(widthDivisor * depth)}px`,
    min: `min 기준 — 축소율 = ${((100 * depth) / minPerspective).toFixed(1)}%`,
  }[term];

  return (
    <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
      {label && <span className="font-medium text-fd-foreground">{label}</span>}
      <span className="tabular-nums">p = max(</span>
      <Chip tone="height" active={term === "height"}>
        h {formatPx(measured.height)}
      </Chip>
      <Chip tone="width" active={term === "width"}>
        w÷{widthDivisor} {formatPx(widthTerm)}
      </Chip>
      <Chip tone="min" active={term === "min"}>
        min {formatPx(minPerspective)}
      </Chip>
      <span className="tabular-nums">) = {formatPx(perspective)}</span>
      <span aria-hidden>·</span>
      <span className="text-fd-foreground">{consequence}</span>
      {legacyScale !== undefined && (
        <span className="ml-auto tabular-nums">
          기존 {legacyScale}: 세로 −{(measured.height * (1 - legacyScale)).toFixed(2)}px
        </span>
      )}
    </div>
  );
}

interface ReadoutCellsProps {
  measured: { width: number; height: number };
  scale: number;
}

function ReadoutCells({ measured, scale }: ReadoutCellsProps) {
  return (
    <>
      <td className="pt-3 px-2 text-right tabular-nums">
        {Math.round(measured.width)}×{Math.round(measured.height)}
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
      <td colSpan={5} className="pt-1.5 pb-3 text-xs text-fd-muted-foreground">
        {children}
      </td>
    </tr>
  );
}

interface ActionButtonPairRowsProps {
  raceLabel: string;
  size: keyof typeof LEGACY_PRESSED_SCALE;
  variant: Variant;
  /** Custom dimensions; omitted for the natural-size pair. */
  width?: number;
  height?: number;
  options: Required<PressScaleOptions>;
  hold: boolean;
}

// One dynamic + static pair with its own readout and candidate race, so the
// custom-size pair gets its own race instead of borrowing the natural one's.
function ActionButtonPairRows({
  raceLabel,
  size,
  variant,
  width,
  height,
  options,
  hold,
}: ActionButtonPairRowsProps) {
  const [ref, measured] = useMeasuredSize();

  const scale = computePressScale(measured, options);
  const legacyScale = LEGACY_PRESSED_SCALE[size];
  const sizeStyle = {
    ...(width && { width }),
    ...(height && { height, minHeight: height }),
  };

  return (
    <>
      <tr>
        <td className="pt-3 pr-4">
          <div className="flex flex-wrap items-center gap-2">
            <ActionButton
              ref={ref}
              size={size}
              variant={variant}
              style={sizeStyle}
              {...(hold && { "data-active": "" })}
            >
              dynamic
            </ActionButton>
            {/* Static partner uses the raw recipe class so usePressScale
                doesn't overwrite the inline --seed-pressed-scale. */}
            <button
              type="button"
              className={actionButton({ variant, size })}
              style={{ ...sizeStyle, "--seed-pressed-scale": legacyScale } as React.CSSProperties}
              {...(hold && { "data-active": "" })}
            >
              {legacyScale}
            </button>
          </div>
        </td>
        <ReadoutCells measured={measured} scale={scale} />
      </tr>
      <NoteRow>
        <CandidateRace
          label={raceLabel}
          measured={measured}
          options={options}
          legacyScale={legacyScale}
        />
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
        <ReadoutCells measured={measured} scale={scale} />
      </tr>
      <NoteRow>
        <CandidateRace measured={measured} options={options} />
      </NoteRow>
    </>
  );
}

// Self-measuring item so each item's inline scale matches what usePressScale
// would compute for that exact item size (heights differ per description).
// The scale target is the Trigger + Footer wrapper, not the root card.
function ScaledCheckSelectBox({
  options,
  hold,
  ...props
}: {
  options: Required<PressScaleOptions>;
  hold: boolean;
} & React.ComponentProps<typeof ScaleAreaCheckSelectBox>) {
  const [ref, measured] = useMeasuredSize<HTMLDivElement>();

  const scale = computePressScale(measured, options);

  return (
    <ScaleAreaCheckSelectBox
      {...props}
      scaleAreaRef={ref}
      scaleAreaProps={{
        className: "press-scale-specimen",
        style: { "--seed-pressed-scale": scale } as React.CSSProperties,
        ...(hold && { "data-active": "" }),
      }}
    />
  );
}

// Full-width SelectBox specimen — spans the whole row, so the w÷divisor
// candidate is easy to trigger. Same local reproduction as the checkmark:
// the select-box recipe does not consume --seed-pressed-scale yet.
function SelectBoxSpecimenRow({
  columns,
  options,
  hold,
}: {
  columns: number;
  options: Required<PressScaleOptions>;
  hold: boolean;
}) {
  const [ref, measured] = useMeasuredSize<HTMLDivElement>();

  const scale = computePressScale(measured, options);

  return (
    <>
      <tr>
        <td colSpan={5} className="pt-3">
          <CheckSelectBoxGroup label={`SelectBox ${columns}열`} columns={columns}>
            <ScaleAreaCheckSelectBox
              label="dynamic"
              defaultChecked
              suffix={<CheckSelectBoxCheckmark />}
              {...(columns === 1 && {
                footer: (
                  <Box px="x5" pb="x5">
                    <Text textStyle="t3Medium">footer 영역 — 누르면 함께 축소된다.</Text>
                  </Box>
                ),
              })}
              scaleAreaRef={ref}
              scaleAreaProps={{
                className: "press-scale-specimen",
                style: { "--seed-pressed-scale": scale } as React.CSSProperties,
                ...(hold && { "data-active": "" }),
              }}
            />
            <ScaledCheckSelectBox
              options={options}
              hold={hold}
              label="dynamic"
              description="description이 있어 item이 더 높다"
              suffix={<CheckSelectBoxCheckmark />}
            />
            {/* Static comparison item — no measurement, fixed legacy-style ratio. */}
            <ScaleAreaCheckSelectBox
              label={`static ${SELECT_BOX_STATIC_SCALE}`}
              suffix={<CheckSelectBoxCheckmark />}
              scaleAreaProps={{
                className: "press-scale-specimen",
                style: { "--seed-pressed-scale": SELECT_BOX_STATIC_SCALE } as React.CSSProperties,
                ...(hold && { "data-active": "" }),
              }}
            />
          </CheckSelectBoxGroup>
        </td>
      </tr>
      <NoteRow>
        <CandidateRace measured={measured} options={options} />
        <div className="mt-1 tabular-nums">
          첫 item 기준 — 실측 {Math.round(measured.width)}×{Math.round(measured.height)} · scale{" "}
          {scale.toFixed(4)} · 세로 −{(measured.height * (1 - scale)).toFixed(2)}px · 가로 −
          {(measured.width * (1 - scale)).toFixed(2)}px. 두 번째 dynamic item은 자기 크기로 따로
          계산되고, static item은 {SELECT_BOX_STATIC_SCALE} 고정이다.
        </div>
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
      {description && (
        <div className="col-span-3 text-xs text-fd-muted-foreground">{description}</div>
      )}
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
  const [variant, setVariant] = React.useState<Variant>("neutralWeak");
  const [hold, setHold] = React.useState(false);

  const options = React.useMemo(
    () => ({ depth, widthDivisor, minPerspective }),
    [depth, widthDivisor, minPerspective],
  );

  return (
    <main className="mx-auto max-w-3xl px-5 py-10">
      <h1 className="text-2xl font-bold">Press Scale Playground</h1>
      <p className="mt-2 text-sm text-fd-muted-foreground">
        누르면 요소는 <code>(p - depth) / p</code> 배로 축소된다 — 기준 크기 p가 클수록 덜 눌린다.
        p는 아래 세 후보 중 최댓값이고, 각 행 아래에 지금 어느 후보가 이기고 있는지 같은 색으로
        표시된다:
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs">
        <Chip tone="height" active>
          h — 요소 높이 (기본)
        </Chip>
        <Chip tone="width" active>
          w ÷ widthDivisor — 넓은 요소 과축소 방지
        </Chip>
        <Chip tone="min" active>
          minPerspective — 작은 요소 과축소 방지
        </Chip>
      </div>
      <p className="mt-3 text-xs text-fd-muted-foreground">
        각 행은 dynamic(동적 계산) · 숫자(기존 고정 scale) 버튼 쌍이다. 기존 고정 scale은 xsmall
        0.95 · small/medium 0.97 · large 0.98. size마다 기본 크기 행과, custom 크기 슬라이더를
        따르는 custom 행이 하나씩 있다. 버튼을 누르고 있거나 아래 '누른 상태 고정'을 켜면 축소가
        보인다. 표 수치는 각 행 dynamic 버튼 기준이고, OS 모션 감소 설정이 켜져 있으면 축소되지
        않는다.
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
            <div className="flex flex-col gap-0.5">
              <span className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                <span>눌러 넣는 깊이 — 축소량(px)을 정한다</span>
                <span className="text-fd-foreground tabular-nums">
                  세로 축소 = {depth}px (높이 기준일 때, 어떤 크기든 동일)
                </span>
              </span>
              <ul className="flex list-disc flex-col gap-0.5 pl-4">
                <li>키우면 — 모든 요소의 눌림이 비례해서 깊어진다.</li>
                <li>
                  줄이면 — 같은 비율로 전부 약해진다. 1px 아래로는 눌림이 거의 지각되지 않는다.
                </li>
              </ul>
            </div>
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
            <div className="flex flex-col gap-0.5">
              <span className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                <span aria-hidden className="h-2 w-2 rounded-full bg-amber-500" />
                <span>
                  넓은 요소 과축소 방지 — 너비가 높이의 {widthDivisor}배를 넘으면 기준이 w ÷{" "}
                  {widthDivisor}로 바뀐다
                </span>
                <span className="text-fd-foreground tabular-nums">
                  발동 시 가로 축소 = {widthDivisor * depth}px (widthDivisor × depth)
                </span>
              </span>
              <ul className="flex list-disc flex-col gap-0.5 pl-4">
                <li>
                  키우면 — 더 넓은 요소만 대상이 되는 대신, 대상이 된 요소는 더 깊게 눌린다(가로
                  축소 한도도 커진다).
                </li>
                <li>줄이면 — 더 많은 요소가 대상이 되는 대신, 눌림은 더 얕아진다.</li>
              </ul>
            </div>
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
            <div className="flex flex-col gap-0.5">
              <span className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                <span aria-hidden className="h-2 w-2 rounded-full bg-rose-500" />
                <span>작은 요소 과축소 방지 — 기준 크기 p가 이 값 아래로 내려가지 않는다</span>
                <span className="text-fd-foreground tabular-nums">
                  발동 시 축소율 ={" "}
                  {minPerspective > 0 ? ((100 * depth) / minPerspective).toFixed(1) : "∞"}% (depth ÷
                  minPerspective)
                </span>
              </span>
              <ul className="flex list-disc flex-col gap-0.5 pl-4">
                <li>키우면 — 더 큰 요소까지 보호 대상이 되고, 보호된 요소는 눌림이 약해진다.</li>
                <li>
                  줄이면 — 보호 범위가 좁아져 작은 요소일수록 깊게 눌린다. 0이면 보호가 꺼진다.
                </li>
              </ul>
            </div>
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

        <div className="grid grid-cols-[7.5rem_1fr] items-center gap-x-3 text-sm">
          <span className="text-fd-muted-foreground">variant</span>
          <RadioGroup
            aria-label="variant"
            value={variant}
            onValueChange={(value) => setVariant(value as Variant)}
          >
            <div className="flex flex-wrap gap-x-4 gap-y-1.5">
              {VARIANTS.map((v) => (
                <RadioGroupItem key={v} value={v} label={v} />
              ))}
            </div>
          </RadioGroup>
        </div>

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
              <th className="py-2 pr-4 text-left font-medium">컴포넌트</th>
              <th className="py-2 px-2 text-right font-medium">실측 w×h</th>
              <th className="py-2 px-2 text-right font-medium">scale</th>
              <th className="py-2 px-2 text-right font-medium">세로 축소</th>
              <th className="py-2 pl-2 text-right font-medium">가로 축소</th>
            </tr>
          </thead>
          <tbody>
            {(["xsmall", "small", "medium", "large"] as const).map((size) => (
              <React.Fragment key={size}>
                <ActionButtonPairRows
                  raceLabel={size}
                  size={size}
                  variant={variant}
                  options={options}
                  hold={hold}
                />
                <ActionButtonPairRows
                  raceLabel={`${size} custom`}
                  size={size}
                  variant={variant}
                  width={customWidth}
                  height={customHeight}
                  options={options}
                  hold={hold}
                />
              </React.Fragment>
            ))}
            <CheckmarkSpecimenRow options={options} hold={hold} />
            <SelectBoxSpecimenRow columns={1} options={options} hold={hold} />
            <SelectBoxSpecimenRow columns={3} options={options} hold={hold} />
          </tbody>
        </table>
      </PressScaleConfigProvider>

      <p className="mt-3 text-xs text-fd-muted-foreground">
        Checkmark medium(20×20)은 실제 쓰이는 인터랙션 요소 중 가장 작은 축 — 기본값에서 이미
        minPerspective(24) 보호가 적용된다. Checkmark와 SelectBox는 아직 컴포넌트 자체에 눌림 축소가
        들어가 있지 않아, 이 페이지에서 ActionButton과 같은 방식을 재현해 적용했다.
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
