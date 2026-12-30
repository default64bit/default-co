"use client";

interface IconProps {
  className?: string;
}

const base = "size-[1em] shrink-0";

export function CpuIcon({ className = "" }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" className={`${base} ${className}`} aria-hidden="true">
      <rect x="4" y="4" width="8" height="8" rx="1" />
      <rect x="6.5" y="6.5" width="3" height="3" fill="currentColor" stroke="none" />
      <path d="M6 2v2M10 2v2M6 12v2M10 12v2M2 6h2M2 10h2M12 6h2M12 10h2" strokeLinecap="square" />
    </svg>
  );
}

export function TerminalIcon({ className = "" }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" className={`${base} ${className}`} aria-hidden="true">
      <rect x="2" y="3" width="12" height="10" rx="1.4" />
      <path d="M5 6.5 7.2 8.2 5 9.9M8.5 10h2.5" strokeLinecap="square" strokeLinejoin="miter" />
    </svg>
  );
}

export function LayersIcon({ className = "" }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" className={`${base} ${className}`} aria-hidden="true">
      <path d="M8 2.5 14 5.8 8 9.1 2 5.8 8 2.5Z" />
      <path d="M2.5 9.2 8 12.2l5.5-3" />
    </svg>
  );
}

export function GlobeIcon({ className = "" }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" className={`${base} ${className}`} aria-hidden="true">
      <circle cx="8" cy="8" r="5.5" />
      <ellipse cx="8" cy="8" rx="2.4" ry="5.5" />
      <path d="M2.8 8h10.4" />
    </svg>
  );
}

export function PulseIcon({ className = "" }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" className={`${base} ${className}`} aria-hidden="true">
      <path d="M1.5 8.5h3l1.7-4 2.6 7 1.7-3h4" strokeLinecap="square" strokeLinejoin="miter" />
    </svg>
  );
}

export function ServerIcon({ className = "" }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" className={`${base} ${className}`} aria-hidden="true">
      <rect x="2.5" y="2.5" width="11" height="4.5" rx="1" />
      <rect x="2.5" y="9" width="11" height="4.5" rx="1" />
      <rect x="4.5" y="4.2" width="1.2" height="1.2" fill="currentColor" stroke="none" />
      <rect x="4.5" y="10.7" width="1.2" height="1.2" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function BriefcaseIcon({ className = "" }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" className={`${base} ${className}`} aria-hidden="true">
      <rect x="2" y="5" width="12" height="8.5" rx="1.3" />
      <path d="M5.5 5V3.5A1 1 0 0 1 6.5 2.5h3a1 1 0 0 1 1 1V5" />
      <path d="M2.2 8.5h11.6" opacity="0.6" />
    </svg>
  );
}

export function GitCommitIcon({ className = "" }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" className={`${base} ${className}`} aria-hidden="true">
      <circle cx="8" cy="8" r="2.6" />
      <path d="M1.5 8h3.9M10.6 8h3.9" strokeLinecap="square" />
    </svg>
  );
}

export function MailIcon({ className = "" }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" className={`${base} ${className}`} aria-hidden="true">
      <rect x="2" y="3.5" width="12" height="9" rx="1.3" />
      <path d="M2.5 4.5 8 8.6l5.5-4.1" />
    </svg>
  );
}

export function CopyIcon({ className = "" }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" className={`${base} ${className}`} aria-hidden="true">
      <rect x="5.5" y="5.5" width="8" height="8" rx="1.1" />
      <path d="M10.5 5.5V3.6a1.1 1.1 0 0 0-1.1-1.1H3.6a1.1 1.1 0 0 0-1.1 1.1v5.8a1.1 1.1 0 0 0 1.1 1.1h1.9" />
    </svg>
  );
}

export function CodeBranchIcon({ className = "" }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" className={`${base} ${className}`} aria-hidden="true">
      <circle cx="4.5" cy="3.8" r="1.6" />
      <circle cx="4.5" cy="12.2" r="1.6" />
      <circle cx="11.5" cy="6.2" r="1.6" />
      <path d="M4.5 5.4v5.2M11.5 7.8c0 2-1.8 2.6-4.5 2.6H4.5" />
    </svg>
  );
}

export function ClockIcon({ className = "" }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" className={`${base} ${className}`} aria-hidden="true">
      <circle cx="8" cy="8" r="5.5" />
      <path d="M8 5v3.2l2.3 1.4" strokeLinecap="square" />
    </svg>
  );
}

export function ExternalLinkIcon({ className = "" }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" className={`${base} ${className}`} aria-hidden="true">
      <path d="M6.5 3.5H3.8a1 1 0 0 0-1 1v7.7a1 1 0 0 0 1 1h7.7a1 1 0 0 0 1-1V9.5" />
      <path d="M9.2 2.8h4v4M13 3 7.5 8.5" strokeLinecap="square" />
    </svg>
  );
}

export function SpecIcon({ specKey }: { specKey: string }) {
  switch (specKey.toLowerCase()) {
    case "os":
      return <CpuIcon />;
    case "host":
      return <ServerIcon />;
    case "shell":
      return <TerminalIcon />;
    case "focus":
      return <LayersIcon />;
    case "location":
      return <GlobeIcon />;
    default:
      return <PulseIcon />;
  }
}
