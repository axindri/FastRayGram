import { Snowfall } from "react-snowfall";

import { useSeasonal } from "@/providers/seasonal-provider";

export function SeasonalOverlay() {
  const { winterEnabled } = useSeasonal();

  if (!winterEnabled) {
    return null;
  }

  return (
    <>
      {/* Cover the viewport on every page; library defaults already ignore pointer events. */}
      <Snowfall snowflakeCount={45} style={{ position: "fixed", inset: 0, width: "100%", height: "100%", zIndex: 20 }} />
    </>
  );
}
