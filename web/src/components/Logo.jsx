import { platformStyle } from '../platforms.js';

export default function Logo({ platform, size = 16 }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" className="logo">
      <path d={platformStyle(platform).icon} fill="currentColor" />
    </svg>
  );
}
