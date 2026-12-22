import { Snowfall } from "react-snowfall";

import { useMediaQuery } from "@/hooks/useMediaQuery";
import { useSeasonal } from "@/providers/seasonal-provider";

export function SeasonalOverlay() {
  const { winterEnabled } = useSeasonal();

  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  if (!winterEnabled || reducedMotion) {
    return null;
  }

  return (
    <>
      {}
      <Snowfall snowflakeCount={45} style={{ position: "fixed", inset: 0, width: "100%", height: "100%", zIndex: 20 }} />
    </>
  );
}
