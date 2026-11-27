import { useId } from 'react';

/**
 * Logo MyBoutique : un sac de shopping marqué d'un « B ».
 * Les couleurs passent par des variables CSS pour permettre les variantes
 * (ex. version inversée sur fond vert) :
 *   --logo-bg-from / --logo-bg-to : dégradé du fond
 *   --logo-fg : sac et anse
 *   --logo-ink : monogramme « B » et œillets
 */
export function Logo({ size = 26, title }: { size?: number; title?: string }) {
  const gradientId = `logo-bg-${useId().replace(/:/g, '')}`;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      className="logo-mark"
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
          <stop offset="0" style={{ stopColor: 'var(--logo-bg-from, #2a8f74)' }} />
          <stop offset="1" style={{ stopColor: 'var(--logo-bg-to, #0f4a3c)' }} />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill={`url(#${gradientId})`} />
      <path
        d="M22.5 26v-4.5c0-5.25 4.25-9.5 9.5-9.5s9.5 4.25 9.5 9.5V26"
        strokeWidth="3.4"
        strokeLinecap="round"
        style={{ stroke: 'var(--logo-fg, #fff)' }}
      />
      <path
        d="M17.6 24h28.8a2 2 0 0 1 2 1.86l1.5 21.6A4.5 4.5 0 0 1 45.4 52H18.6a4.5 4.5 0 0 1-4.5-4.54l1.5-21.6a2 2 0 0 1 2-1.86Z"
        style={{ fill: 'var(--logo-fg, #fff)' }}
      />
      <circle cx="22.5" cy="29" r="1.9" style={{ fill: 'var(--logo-ink, #1f6f5c)' }} />
      <circle cx="41.5" cy="29" r="1.9" style={{ fill: 'var(--logo-ink, #1f6f5c)' }} />
      <path
        d="M28 32h5a3.5 3.5 0 0 1 0 7h-5h5.75a3.5 3.5 0 0 1 0 7H28Z"
        strokeWidth="3.6"
        strokeLinejoin="round"
        style={{ stroke: 'var(--logo-ink, #1f6f5c)' }}
      />
    </svg>
  );
}
