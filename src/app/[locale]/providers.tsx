"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionary";
import { I18nProvider } from "@/i18n/I18nProvider";
import { retryDelayMs, worthRetrying } from "@/services/wikiService";

export function Providers({
  locale,
  t,
  children,
}: {
  locale: Locale;
  t: Dictionary;
  children: React.ReactNode;
}) {
  // Created lazily so each browser session gets one client, never shared across requests.
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            // Wiki content changes at deploy time, not per-visit — refetching on
            // every window focus would be pure noise.
            staleTime: 5 * 60 * 1000,
            refetchOnWindowFocus: false,
            retry: worthRetrying,
            retryDelay: retryDelayMs,
          },
        },
      }),
  );

  return (
    <QueryClientProvider client={queryClient}>
      <I18nProvider locale={locale} t={t}>
        {children}
      </I18nProvider>
    </QueryClientProvider>
  );
}
