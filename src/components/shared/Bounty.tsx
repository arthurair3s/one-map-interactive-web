import type { Locale } from "@/i18n/config";

/** What the Marines pay for someone. Not everybody has one: then there's nothing to show. */
export function Bounty({ value, locale }: { value: number | null; locale: Locale }) {
  if (value === null) return null;

  return (
    <span className="rounded-full bg-accent-100 px-2.5 py-0.5 text-[11px] font-medium text-accent-700 tabular-nums">
      ฿ {value.toLocaleString(locale)}
    </span>
  );
}
