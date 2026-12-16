import React from "react";
import { getHubProjects, type ProjectItem, type RegionHub } from "../../data/projects";
import { UiIcon } from "../awesome-ui/UiIcon";

export interface RegionWeatherCardProps {
  hub: RegionHub;
  onSelectProject: (project: ProjectItem) => void;
  onOpenArchive: () => void;
}

const LandmarkSilhouette: React.FC<{ landmark: RegionHub["landmark"] }> = ({
  landmark,
}) => {
  if (landmark === "tokyo") {
    return (
      <svg viewBox="0 0 88 76" className="h-16 w-20 shrink-0" aria-hidden="true">
        {/* Soft misty sumi skyline wash */}
        <path
          d="M4 70 L4 54 L14 54 L14 70 M18 70 L18 46 L26 46 L26 70 M54 70 L54 50 L62 50 L62 70"
          fill="var(--atlas-ink-3)"
          opacity="0.16"
        />
        {/* Tokyo Tower lattice & spire */}
        <g stroke="var(--atlas-ink)" strokeLinecap="round" fill="none" opacity="0.62">
          <path d="M40 8 V20" strokeWidth="1.2" />
          <path d="M35 28 L40 16 L45 28" strokeWidth="1.15" />
          <path d="M26 70 C33 52, 36 38, 37 22" strokeWidth="1.3" />
          <path d="M54 70 C47 52, 44 38, 43 22" strokeWidth="1.3" />
          <path d="M31 54 H49 M34 42 H46 M35 32 H45" strokeWidth="1.1" />
          <path d="M29 66 L50 54 M51 66 L30 54 M34 52 L45 42 M46 52 L35 42" strokeWidth="0.75" opacity="0.7" />
        </g>
        {/* Delicate blush sakura twig & floating petals */}
        <path
          d="M84 44 C72 48, 62 54, 48 56"
          fill="none"
          stroke="var(--atlas-ink-2)"
          strokeWidth="1.1"
          strokeLinecap="round"
          opacity="0.55"
        />
        <g fill="var(--atlas-sakura)" opacity="0.78">
          <circle cx="52" cy="54" r="3" />
          <circle cx="62" cy="49" r="3.4" />
          <circle cx="71" cy="52" r="2.8" />
          <circle cx="77" cy="44" r="2.5" />
          <circle cx="44" cy="60" r="1.9" fill="var(--atlas-sakura-soft)" />
          <circle cx="66" cy="59" r="1.7" />
        </g>
        <path d="M4 70 H84" stroke="var(--atlas-ink)" strokeWidth="1" opacity="0.35" />
      </svg>
    );
  }

  if (landmark === "shanghai") {
    return (
      <svg viewBox="0 0 88 76" className="h-16 w-20 shrink-0" aria-hidden="true">
        <path
          d="M6 70 V48 H18 V70 M54 70 V34 L64 26 V70 M68 70 V42 H78 V70"
          fill="var(--atlas-ink-3)"
          opacity="0.18"
        />
        <g stroke="var(--atlas-ink)" fill="none" strokeLinecap="round" opacity="0.68">
          <path d="M34 8 V20 M27 70 L32 22 M41 70 L36 22" strokeWidth="1.25" />
          <circle cx="34" cy="28" r="4.5" strokeWidth="1.2" fill="var(--atlas-surface-solid)" />
          <circle cx="34" cy="47" r="6.8" strokeWidth="1.25" fill="var(--atlas-surface-solid)" />
          <path d="M22 70 L30 53 M46 70 L38 53" strokeWidth="1.1" />
        </g>
        <path d="M4 70 H84" stroke="var(--atlas-ink)" strokeWidth="1" opacity="0.35" />
      </svg>
    );
  }

  if (landmark === "singapore") {
    return (
      <svg viewBox="0 0 88 76" className="h-16 w-20 shrink-0" aria-hidden="true">
        {/* Marina Bay Sands + Supertrees mist */}
        <g stroke="var(--atlas-ink)" fill="none" strokeLinecap="round" opacity="0.65">
          <path d="M16 32 Q 40 28 66 25 L68 29 Q 42 32 14 35 Z" strokeWidth="1.15" />
          <path d="M22 70 L24 34 M38 70 L39 31 M54 70 L53 28 M29 70 L30 33 M45 70 L45 30 M60 70 L58 27" strokeWidth="1.15" />
          <path d="M74 70 V44 M68 44 H80" strokeWidth="1.1" opacity="0.7" />
        </g>
        <path d="M4 70 H84" stroke="var(--atlas-ink)" strokeWidth="1" opacity="0.35" />
      </svg>
    );
  }

  if (landmark === "hong-kong") {
    return (
      <svg viewBox="0 0 88 76" className="h-16 w-20 shrink-0" aria-hidden="true">
        <path d="M4 70 Q 22 44, 48 56 T 84 62 V70 Z" fill="var(--atlas-ink-3)" opacity="0.14" />
        <g stroke="var(--atlas-ink)" fill="none" strokeLinecap="round" opacity="0.68">
          <path d="M42 12 V70 M32 70 V28 L42 18 L52 28 V70" strokeWidth="1.2" />
          <path d="M32 46 L52 30 M32 30 L52 46 M32 62 L52 46" strokeWidth="0.95" opacity="0.75" />
          <path d="M18 70 V38 H28 V70 M58 70 V34 H68 V70" strokeWidth="1.05" opacity="0.55" />
        </g>
        <path d="M4 70 H84" stroke="var(--atlas-ink)" strokeWidth="1" opacity="0.35" />
      </svg>
    );
  }

  if (landmark === "frankfurt") {
    return (
      <svg viewBox="0 0 88 76" className="h-16 w-20 shrink-0" aria-hidden="true">
        <g stroke="var(--atlas-ink)" fill="none" strokeLinecap="round" opacity="0.65">
          <path d="M22 70 V34 H32 V70 M36 70 V20 L46 12 V70 M52 70 V26 H62 V70" strokeWidth="1.15" />
          <path d="M46 6 V12 M36 32 H46 M36 46 H46 M52 42 H62" strokeWidth="0.95" opacity="0.7" />
        </g>
        <path d="M4 70 H84" stroke="var(--atlas-ink)" strokeWidth="1" opacity="0.35" />
      </svg>
    );
  }

  // us-west: Golden Gate suspension towers & mist
  return (
    <svg viewBox="0 0 88 76" className="h-16 w-20 shrink-0" aria-hidden="true">
      <g stroke="var(--atlas-ink)" fill="none" strokeLinecap="round" opacity="0.66">
        <path d="M24 22 V70 M60 22 V70" strokeWidth="1.35" />
        <path d="M6 52 C14 48, 20 36, 24 22 C36 48, 48 48, 60 22 C65 36, 72 48, 82 52" strokeWidth="1.15" />
        <path d="M4 54 H84" strokeWidth="1.2" />
        <path d="M36 42 V54 M42 44 V54 M48 42 V54 M16 42 V54 M70 42 V54" strokeWidth="0.8" opacity="0.6" />
      </g>
      <path d="M4 70 H84" stroke="var(--atlas-ink)" strokeWidth="1" opacity="0.35" />
    </svg>
  );
};

export const RegionWeatherCard: React.FC<RegionWeatherCardProps> = ({
  hub,
  onSelectProject,
  onOpenArchive,
}) => {
  const hubProjects = getHubProjects(hub.id);
  const topProjects = hubProjects.slice(0, 2);

  return (
    <aside
      data-region-weather-card
      aria-label="Active Region Climate & Deployments"
      className="atlas-card relative z-20 w-full rounded-2xl p-4 xl:w-[244px]"
    >
      {/* Header Row */}
      <div className="flex items-center justify-between gap-2">
        <div className="font-atlas-mono flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[var(--atlas-ink)]">
          <span
            aria-hidden="true"
            className="h-2 w-2 rounded-full"
            style={{
              backgroundColor:
                hub.pinColor === "cobalt"
                  ? "var(--atlas-cobalt)"
                  : "var(--atlas-vermilion)",
            }}
          />
          <span>{hub.name}</span>
        </div>

        <button
          type="button"
          onClick={onOpenArchive}
          aria-label="Inspect region archive"
          className="font-atlas-mono text-xs text-[var(--atlas-ink-2)] transition-colors hover:text-[var(--atlas-ink)]"
        >
          ↗
        </button>
      </div>

      {/* Weather + Sumi Ink-Wash City Miniature */}
      <div className="mt-2.5 flex items-end justify-between gap-2">
        <div>
          <div className="flex items-center gap-1.5">
            <UiIcon
              name={hub.weatherKind === "rain" ? "activity" : "globe"}
              size={15}
              className="text-[var(--atlas-ink-2)]"
            />
            <span className="font-display-sans text-2xl font-medium tracking-tight text-[var(--atlas-ink)]">
              {hub.tempC}°C
            </span>
          </div>
          <p className="mt-0.5 text-[11px] font-medium text-[var(--atlas-ink-2)]">
            {hub.weatherLabel}
          </p>
          <p className="font-atlas-mono mt-0.5 text-[9.5px] text-[var(--atlas-ink-3)]">
            H: {hub.highC}°C  L: {hub.lowC}°C
          </p>
        </div>

        <LandmarkSilhouette landmark={hub.landmark} />
      </div>

      {/* Local Deployments Shortcut */}
      {topProjects.length > 0 && (
        <div className="mt-3 space-y-1 border-t border-[var(--atlas-line)] pt-2.5">
          {topProjects.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => onSelectProject(p)}
              className="flex w-full items-center justify-between gap-2 rounded-lg px-1.5 py-1 text-left text-[11px] text-[var(--atlas-ink-2)] transition-colors hover:bg-[var(--atlas-bg)] hover:text-[var(--atlas-ink)]"
            >
              <span className="truncate font-medium">{p.name}</span>
              <span className="font-atlas-mono shrink-0 text-[9.5px] text-[var(--atlas-ink-3)]">
                {p.category}
              </span>
            </button>
          ))}
        </div>
      )}
    </aside>
  );
};
