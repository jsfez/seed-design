import type { Metadata } from "next";

import { PressScalePlayground } from "./playground";

export const metadata: Metadata = {
  title: "Press Scale Playground",
  description: "동적 pressed scale 파라미터 실험 페이지",
};

export default function PressScalePage() {
  return <PressScalePlayground />;
}
