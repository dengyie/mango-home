import React from "react";

/**
 * Restrained Oriental scroll painting ornament: top-right ink branch,
 * lower-right gentle ink-wash mountain base, and subtle golden leaf accents.
 */
export const InkScrollDecor: React.FC = () => (
  <div
    aria-hidden="true"
    className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
  >
    {/* Top-right Sumi ink twig & blossoms */}
    <svg
      viewBox="0 0 320 260"
      className="absolute top-0 right-0 h-56 w-72 text-[var(--atlas-ink)] opacity-[0.22] sm:h-68 sm:w-84"
    >
      <path
        d="M320 18 Q 252 44 196 86 Q 158 114 114 116"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <path
        d="M244 52 Q 214 26 178 14"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      <path
        d="M210 76 Q 238 110 262 142"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
      <ellipse cx="192" cy="84" rx="5" ry="2.4" transform="rotate(-24 192 84)" fill="currentColor" />
      <ellipse cx="164" cy="103" rx="4.5" ry="2.2" transform="rotate(18 164 103)" fill="currentColor" />
      <ellipse cx="122" cy="115" rx="4" ry="2" transform="rotate(-12 122 115)" fill="currentColor" />
      <ellipse cx="222" cy="36" rx="4.5" ry="2" transform="rotate(32 222 36)" fill="currentColor" />
      <ellipse cx="250" cy="126" rx="4" ry="2" transform="rotate(42 250 126)" fill="currentColor" />
    </svg>

    {/* Subtle watercolor wash sweep along bottom scroll margin */}
    <svg
      viewBox="0 0 600 120"
      preserveAspectRatio="none"
      className="absolute right-0 bottom-0 h-24 w-2/3 text-[var(--atlas-ink)] opacity-[0.06]"
    >
      <path
        d="M120 120 Q 260 64 380 86 T 600 42 L 600 120 Z"
        fill="currentColor"
      />
    </svg>

    {/* Subtle pale golden ginkgo accents */}
    <svg
      viewBox="0 0 28 28"
      className="absolute top-28 right-36 hidden h-6 w-6 text-[var(--atlas-amber)] opacity-45 xl:block"
    >
      <path
        d="M14 24 C14 18, 5 15, 4 7 C9 9, 12 8, 14 11 C16 8, 19 9, 24 7 C23 15, 14 18, 14 24 Z"
        fill="currentColor"
      />
    </svg>
    <svg
      viewBox="0 0 28 28"
      className="absolute bottom-28 left-[34%] hidden h-5 w-5 -rotate-25 text-[var(--atlas-amber)] opacity-40 xl:block"
    >
      <path
        d="M14 24 C14 18, 5 15, 4 7 C9 9, 12 8, 14 11 C16 8, 19 9, 24 7 C23 15, 14 18, 14 24 Z"
        fill="currentColor"
      />
    </svg>
  </div>
);
