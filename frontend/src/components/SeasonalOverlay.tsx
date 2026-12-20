import { Snowfall } from "react-snowfall";

import { GarlandOverlay } from "@/components/GarlandOverlay";
import { useSeasonal } from "@/providers/seasonal-provider";

export function SeasonalOverlay() {
  const { winterEnabled } = useSeasonal();

  if (!winterEnabled) {
    return null;
  }

  return (
    <>
      {/* Cover the viewport on every page; library defaults already ignore pointer events. */}
      <Snowfall style={{ position: "fixed", inset: 0, width: "100%", height: "100%", zIndex: 20 }} />
      <GarlandOverlay />
    </>
  );
}
