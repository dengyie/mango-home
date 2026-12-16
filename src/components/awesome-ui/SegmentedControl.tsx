// Source: awesome-ui v3.19.0 llms.txt #265
import React from "react";
import { UiIcon, type UiIconName } from "./UiIcon";

export interface SegmentOption {
  value: string;
  label: string;
  /** Optional UiIcon name rendered before the label. */
  icon?: UiIconName;
  /** Optional count chip rendered after the label. */
  badge?: string | number;
  /** Optional extra attributes forwarded to the segment button (e.g. data-* hooks). */
  buttonProps?: React.ButtonHTMLAttributes<HTMLButtonElement> &
    Record<string, string | boolean | undefined>;
}

export interface SegmentedControlProps {
  options: SegmentOption[];
  value?: string;
  onChange?: (value: string) => void;
  /** `pill` (default) docks a sliding thumb into a subtle track; `underline` uses a bottom border indicator. */
  variant?: "pill" | "underline";
  size?: "sm" | "md";
  disabled?: boolean;
  fullWidth?: boolean;
  ariaLabel?: string;
  className?: string;
  thumbClassName?: string;
  activeButtonClassName?: string;
  inactiveButtonClassName?: string;
}

export const SegmentedControl: React.FC<SegmentedControlProps> = ({
  options,
  value,
  onChange,
  variant = "pill",
  size = "md",
  disabled = false,
  fullWidth = false,
  ariaLabel = "Options",
  className = "",
  thumbClassName = "bg-[var(--atlas-surface-solid)] shadow-2xs",
  activeButtonClassName = "text-[var(--atlas-ink)]",
  inactiveButtonClassName = "text-[var(--atlas-ink-3)] hover:text-[var(--atlas-ink)]",
}) => {
  const current = value ?? options[0]?.value ?? "";
  const activeIndex = Math.max(
    0,
    options.findIndex((option) => option.value === current)
  );
  const segmentCount = options.length;
  const pad = size === "sm" ? "px-2.5" : "px-3.5";
  const height = size === "sm" ? "h-7" : "h-8";

  if (variant === "underline") {
    return (
      <div
        data-segmented-control={variant}
        role="radiogroup"
        aria-label={ariaLabel}
        className={`inline-flex items-stretch border-b border-[var(--atlas-line)] ${className}`}
      >
        {options.map((option) => {
          const active = option.value === current;
          const { className: extraClass = "", ...restButtonProps } =
            option.buttonProps ?? {};
          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={active ? "true" : "false"}
              data-segment={option.value}
              data-segment-active={active ? "true" : "false"}
              disabled={disabled}
              onClick={() => !disabled && onChange?.(option.value)}
              {...restButtonProps}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap border-b-2 px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--atlas-gold)] ${
                active
                  ? `border-[var(--atlas-ink)] ${activeButtonClassName}`
                  : `border-transparent ${inactiveButtonClassName}`
              } ${disabled ? "cursor-not-allowed opacity-50" : ""} ${extraClass}`}
            >
              {option.icon && <UiIcon name={option.icon} size={14} />}
              {option.label}
              {option.badge !== undefined && (
                <span className="rounded-full bg-[var(--atlas-bg)] px-1.5 py-px font-mono text-[10px] text-[var(--atlas-ink-3)]">
                  {option.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div
      data-segmented-control={variant}
      role="radiogroup"
      aria-label={ariaLabel}
      className={`relative inline-flex rounded-full border border-[var(--atlas-line)] bg-[var(--atlas-bg)] p-0.5 ${
        fullWidth ? "flex w-full" : ""
      } ${className}`}
    >
      {segmentCount > 0 && (
        <span
          data-segment-thumb
          aria-hidden="true"
          className={`absolute inset-y-0.5 rounded-full transition-[left,width] duration-200 ${thumbClassName}`}
          style={{
            left: `calc(${(activeIndex / segmentCount) * 100}% + 2px)`,
            width: `calc(${100 / segmentCount}% - 4px)`,
          }}
        />
      )}
      {options.map((option) => {
        const active = option.value === current;
        const { className: extraClass = "", ...restButtonProps } =
          option.buttonProps ?? {};
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={active ? "true" : "false"}
            data-segment={option.value}
            data-segment-active={active ? "true" : "false"}
            disabled={disabled}
            onClick={() => !disabled && onChange?.(option.value)}
            {...restButtonProps}
            className={`relative z-[1] flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-full text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--atlas-gold)] ${
              active ? activeButtonClassName : inactiveButtonClassName
            } ${height} ${pad} ${disabled ? "cursor-not-allowed opacity-50" : ""} ${extraClass}`}
          >
            {option.icon && <UiIcon name={option.icon} size={14} />}
            {option.label}
            {option.badge !== undefined && (
              <span className="rounded-full bg-[var(--atlas-bg)] px-1.5 py-px font-mono text-[10px] text-[var(--atlas-ink-3)]">
                {option.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
};

export default SegmentedControl;
