"use client";

import { useI18n } from "@/i18n/I18nProvider";

/** Bottom-left "where you are" card. The eyebrow is the one place accent red
 *  appears on the map screen — see design-system.md. */
export function ContextBadge() {
  const { t } = useI18n();

  return (
    <div className="pointer-events-none absolute bottom-32 left-4 max-w-[210px] rounded-lg border border-chrome-border bg-chrome px-3.5 py-2.5 shadow-float backdrop-blur-md select-none sm:bottom-28 sm:left-6">
      <p className="text-[11px] font-medium tracking-[0.04em] text-accent-500 uppercase">
        {t.map.mode}
      </p>
      <p className="mt-0.5 text-[15px] font-medium text-text">{t.map.title}</p>
    </div>
  );
}
