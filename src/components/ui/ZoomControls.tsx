"use client";

import { useI18n } from "@/i18n/I18nProvider";

export function ZoomControls({ onZoomIn, onZoomOut }: { onZoomIn: () => void; onZoomOut: () => void }) {
  const { t } = useI18n();

  return (
    // The minimap will land directly below this stack — the corner is already its shape.
    <div className="absolute right-4 bottom-32 flex flex-col gap-1.5 sm:right-6 sm:bottom-28">
      <ZoomButton label={t.map.zoomIn} onClick={onZoomIn}>
        <line x1="12" y1="5" x2="12" y2="19" />
        <line x1="5" y1="12" x2="19" y2="12" />
      </ZoomButton>
      <ZoomButton label={t.map.zoomOut} onClick={onZoomOut}>
        <line x1="5" y1="12" x2="19" y2="12" />
      </ZoomButton>
    </div>
  );
}

function ZoomButton({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className="flex size-8 items-center justify-center rounded-md border border-chrome-border bg-chrome text-text shadow-float backdrop-blur-md transition-transform duration-[120ms] active:scale-95"
    >
      <svg
        width="14"
        height="14"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        aria-hidden="true"
      >
        {children}
      </svg>
    </button>
  );
}
