// Adapted from SDCoreJS Angular v19 at 085d4788d (assets/images), MIT. The colors come from the theme.
import type { ReactNode } from 'react';

function Picture({ children }: { children: ReactNode }) {
  return (
    <svg
      className="sd-layout-picture"
      viewBox="0 0 192 192"
      width="192"
      height="192"
      fill="none"
      aria-hidden="true"
    >
      <circle cx="96" cy="98" r="64" className="sd-layout-picture__back" />
      <ellipse cx="96" cy="160" rx="50" ry="4.5" className="sd-layout-picture__shadow" />
      {children}
    </svg>
  );
}

export function ForbiddenPicture() {
  return (
    <Picture>
      <g className="sd-layout-picture__shape" strokeWidth="2" strokeLinejoin="round">
        <path d="M96 38 138 54v42c0 26-20 44-42 50-22-6-42-24-42-50V54Z" />
      </g>
      <path
        d="M96 50 128 62v30c0 18-14 32-32 38-18-6-32-20-32-38V62Z"
        className="sd-layout-picture__paper"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <path
        d="m82 76 28 28m0-28-28 28"
        className="sd-layout-picture__line"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <circle cx="40" cy="60" r="2.5" className="sd-layout-picture__dot" />
      <circle cx="156" cy="50" r="3" className="sd-layout-picture__dot" />
      <circle cx="36" cy="124" r="2.2" className="sd-layout-picture__dot" />
    </Picture>
  );
}

export function NotFoundPicture() {
  return (
    <Picture>
      <rect
        x="46"
        y="58"
        width="80"
        height="80"
        rx="8"
        className="sd-layout-picture__paper"
        strokeWidth="2"
      />
      <path
        d="M114 58 126 70h-12Z"
        className="sd-layout-picture__shape"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path
        d="M76 86a10 10 0 1 1 16 8c-2 1.5-6 4-6 10m0 14v.1"
        className="sd-layout-picture__line"
        strokeWidth="5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="132" cy="112" r="22" className="sd-layout-picture__shape" strokeWidth="2.5" />
      <path d="m148 128 14 16" className="sd-layout-picture__line" strokeWidth="5" strokeLinecap="round" />
      <circle cx="38" cy="50" r="2.5" className="sd-layout-picture__dot" />
      <circle cx="148" cy="44" r="3" className="sd-layout-picture__dot" />
    </Picture>
  );
}
