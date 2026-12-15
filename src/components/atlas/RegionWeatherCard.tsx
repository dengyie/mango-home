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
      <svg viewBox="0 0 56 64" className="h-14 w-12 text-[var(--atlas-ink)]/65" aria-hidden="true">
        <path d="M28 4 L28 16 M22 24 L28 16 L34 24 M19 40 L37 40 M15 58 L24 22 M41 58 L32 22 M20 49 L36 49 M8 58 L48 58" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
      </svg>
    );
  }
  if (landmark === "shanghai") {
    return (
      <svg viewBox="0 0 56 64" className="h-14 w-12 text-[var(--atlas-ink)]/65" aria-hidden="true">
        <path d="M28 5 L28 16 M22 58 L28 18 L34 58 M8 58 L48 58" fill="none" stroke="currentColor" strokeWidth="1.2" />
        <circle cx="28" cy="24" r="4.5" fill="none" stroke="currentColor" strokeWidth="1.2" />
        <circle cx="28" cy="40" r="6" fill="none" stroke="currentColor" strokeWidth="1.2" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 56 64" className="h-14 w-12 text-[var(--atlas-ink)]/65" aria-hidden="true">
      <path d="M12 58 L12 30 L22 30 L22 58 M26 58 L26 20 L36 16 L36 58 M40 58 L40 34 L48 34 L48 58 M6 58 L50 58" fill="none" stroke="currentColor" strokeWidth="1.2" />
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
      className="atlas-card relative z-20 w-full rounded-2xl p-4 xl:w-[238px]"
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

      {/* Weather + Landmark */}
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
