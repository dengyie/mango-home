// 已查 awesome-ui v3.19.0 registry 无对应组件 — 自研双轨对向动态标语带（全宽 Kinetic Marquee）
import React from "react";

const TOP_ITEMS = [
  "AGENTFLEET v6.8.8",
  "AWESOMEUI 284x3",
  "ONEVIDEO 11-STAGE FSM",
  "DECIDEX <100MS",
  "MANGOAPI CIRCUIT BREAKER",
  "ONEIMAGE MI-GAN",
  "ONEMAIL PASSKEYS",
  "TETHERLY LAN MESH",
  "2FAHUB MACHINE API",
  "LOCKKEY ZERO-KNOWLEDGE",
];

const BOTTOM_ITEMS = [
  "AUTONOMOUS AGENT CONTROL PLANE",
  "LIQUID GLASS MATERIAL",
  "LOCAL-FIRST WORKBENCHES",
  "NAVIER-STOKES WEBGL FLUID",
  "FULL-STACK INFRASTRUCTURE",
  "OPEN SOURCE ECOSYSTEM",
];

export const KineticMarquee: React.FC = () => {
  return (
    <section
      aria-label="核心能力动态索引带"
      className="mh-marquee-group relative w-full overflow-hidden border-y border-[var(--line)] bg-[var(--surface)]/35 mh-glass py-5 select-none"
    >
      {/* Left/Right edge fade masks */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 z-10 w-16 bg-gradient-to-r from-[var(--paper-solid)] to-transparent sm:w-28"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 right-0 z-10 w-16 bg-gradient-to-l from-[var(--paper-solid)] to-transparent sm:w-28"
      />

      <div className="space-y-3">
        {/* Top Row: Solid monospace pills */}
        <div className="mh-marquee-track">
          {[0, 1].map((dup) => (
            <div key={dup} aria-hidden={dup === 1 || undefined} className="flex items-center gap-6 pr-6">
              {TOP_ITEMS.map((item) => (
                <span key={`${dup}-${item}`} className="inline-flex items-center gap-4">
                  <span className="font-mono-code text-xs font-semibold tracking-[0.16em] text-[var(--ink)] sm:text-sm">
                    {item}
                  </span>
                  <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />
                </span>
              ))}
            </div>
          ))}
        </div>

        {/* Bottom Row: Editorial stroke typography */}
        <div className="mh-marquee-track-reverse">
          {[0, 1].map((dup) => (
            <div key={dup} aria-hidden={dup === 1 || undefined} className="flex items-center gap-8 pr-8">
              {BOTTOM_ITEMS.map((item) => (
                <span key={`${dup}-${item}`} className="inline-flex items-center gap-8">
                  <span className="font-serif-display mh-text-stroke text-lg font-bold tracking-[0.08em] uppercase sm:text-2xl">
                    {item}
                  </span>
                  <span aria-hidden="true" className="text-xs font-semibold text-[var(--accent)]">
                    /
                  </span>
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default KineticMarquee;
