import { useEffect } from "react";
import { StringLights, type StringOptions } from "string-lights-react";

const GARLAND_OPTIONS: StringOptions = {
  layout: "roofline",
  colors: "multicolor",
  interactive: false,
  pagePosition: "fixed",
  sag: 22,
  size: 0.82,
  anchorCount: 4,
};

export function GarlandOverlay() {
  useEffect(() => {
    let frame = 0;
    const pullToTop = () => {
      const svg = document.querySelector<SVGSVGElement>("body > svg[data-string]");
      if (!svg) {
        frame = requestAnimationFrame(pullToTop);
        return;
      }
      // Keep the wire under the top banners and near the top edge when banners are absent.
      const bannerHeight = getComputedStyle(document.documentElement).getPropertyValue("--app-banner-height").trim() || "0px";
      svg.style.zIndex = "25";
      svg.style.transform = `translateY(calc(${bannerHeight} - 8px))`;
    };
    pullToTop();
    const observer = new MutationObserver(pullToTop);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["style"] });
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      const svg = document.querySelector<SVGSVGElement>("body > svg[data-string]");
      if (svg) {
        svg.style.transform = "";
      }
    };
  }, []);

  return (
    <StringLights
      fullPage
      aria-hidden="true"
      options={GARLAND_OPTIONS}
      style={{
        position: "fixed",
        width: 0,
        height: 0,
        overflow: "hidden",
        pointerEvents: "none",
      }}
    />
  );
}
