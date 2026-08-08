"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { locales } from "@/i18n/config";
import { useI18n } from "@/i18n/I18nProvider";

/**
 * Real links, not a client-side toggle: switching language switches URL, so both
 * versions are indexable and shareable.
 */
export function LocaleSwitch() {
  const { locale, t } = useI18n();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const query = searchParams.toString();
  const rest = pathname.split("/").slice(2).join("/");

  return (
    <div
      aria-label={t.locale.label}
      className="flex h-8 shrink-0 overflow-hidden rounded-md border border-border bg-surface"
    >
      {locales.map((code) => {
        const isActive = code === locale;

        return (
          <Link
            key={code}
            href={`/${code}${rest ? `/${rest}` : ""}${query ? `?${query}` : ""}`}
            aria-current={isActive ? "true" : undefined}
            className={`flex items-center px-2.5 text-xs font-medium transition-colors duration-[120ms] ${
              isActive ? "bg-primary-500 text-white" : "text-text-mute hover:text-text"
            }`}
          >
            {code.toUpperCase()}
          </Link>
        );
      })}
    </div>
  );
}
