import React, { useEffect, useState } from "react";
import AmberEmbersBackdrop from "./awesome-ui/AmberEmbersBackdrop";
import { PointerRipples } from "./awesome-ui/PointerRipples";

const THEME_EVENT = "mango-home-theme-change";

export interface SiteAmbientBackdropProps {
  variant?: "hero" | "workspace";
}

function readIsDarkTheme(): boolean {
  if (typeof document === "undefined") return true;
  const root = document.documentElement;
  if (root.dataset.resolvedTheme === "light") return false;
  if (root.dataset.resolvedTheme === "dark") return true;
  return root.classList.contains("dark");
}

function detectLowPowerDevice(): boolean {
  if (typeof window === "undefined") return false;
  const narrow = window.innerWidth > 0 && window.innerWidth < 768;
  const coarse =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(pointer: coarse)").matches;
  const lowCores =
    typeof navigator !== "undefined" &&
    typeof navigator.hardwareConcurrency === "number" &&
    navigator.hardwareConcurrency > 0 &&
    navigator.hardwareConcurrency <= 4;
  return narrow || coarse || lowCores;
}

export const SiteAmbientBackdrop: React.FC<SiteAmbientBackdropProps> = ({
  variant = "hero",
}) => {
  const [isDark, setIsDark] = useState<boolean>(readIsDarkTheme);
  const [isLowPower] = useState<boolean>(detectLowPowerDevice);

  useEffect(() => {
    setIsDark(readIsDarkTheme());

    const syncTheme = () => {
      setIsDark(readIsDarkTheme());
    };

    window.addEventListener(THEME_EVENT, syncTheme);

    let observer: MutationObserver | null = null;
    if (typeof MutationObserver === "function") {
      observer = new MutationObserver(syncTheme);
      observer.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ["class", "data-resolved-theme"],
      });
    }

    return () => {
      window.removeEventListener(THEME_EVENT, syncTheme);
      observer?.disconnect();
    };
  }, []);

  const isHero = variant === "hero";
  const emberDensity = isDark
    ? isHero
      ? isLowPower
        ? 46
        : 68
      : isLowPower
        ? 32
        : 48
    : isHero
      ? isLowPower
        ? 40
        : 58
      : isLowPower
        ? 28
        : 44;

  return (
    <div
      data-site-backdrop={variant}
      aria-hidden="true"
      className="mh-backdrop pointer-events-none fixed inset-0 z-0 overflow-hidden"
    >
      <AmberEmbersBackdrop
        className="!absolute inset-0 h-full w-full pointer-events-none"
        baseColor={isDark ? "#070709" : "#f6efe4"}
        midColor={isDark ? "#1a1510" : "#eedec7"}
        bloomColor={isDark ? "#7c471b" : "#d99b52"}
        bloomOpacity={isDark ? 0.58 : 0.44}
        vignetteColor={isDark ? "rgba(0,0,0,0.62)" : "rgba(124,62,18,0.16)"}
        emberColor={isDark ? "#fc7800" : "#d97706"}
        emberCoreColor={isDark ? "#ffe29a" : "#fef08a"}
        emberBlend={isDark ? "lighter" : "source-over"}
        density={emberDensity}
        maxDpr={isLowPower ? 1.0 : 1.25}
        maxFps={isLowPower ? 24 : 32}
        speed={0.9}
        interactive
      />
      <PointerRipples
        className="!absolute inset-0 h-full w-full pointer-events-none"
        lightMode={!isDark}
        simResolution={isLowPower ? 96 : 128}
        dyeResolution={isLowPower ? 448 : 640}
        pressureIterations={isLowPower ? 12 : 16}
        maxPixelRatio={isLowPower ? 1.0 : 1.25}
        opacity={isDark ? 0.56 : 0.52}
        colorIntensity={0.36}
        colorSaturation={isDark ? 0.8 : 0.88}
        colorValue={isDark ? 1.0 : 0.86}
        splatRadius={0.26}
        densityDissipation={isDark ? 1.85 : 1.95}
        idleMs={isLowPower ? 2200 : 3400}
      />
      <div className="mh-hero-glow pointer-events-none absolute inset-0 opacity-45 dark:opacity-35" />
      <div className="mh-ambient-veil pointer-events-none absolute inset-0" />
    </div>
  );
};

export default SiteAmbientBackdrop;
