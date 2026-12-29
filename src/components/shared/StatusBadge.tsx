import type { Dictionary } from "@/i18n/dictionary";
import type { CharacterStatus } from "@/types/wiki";

// Status comes from a closed backend enum and is deliberately not translated there
// (backend-planning.md §9.1) — both the colour mapping and the label are a frontend
// concern, the label via the `status` dictionary namespace (t.status[status]). Labels don't agree with
// anybody's gender: the data doesn't say it, and Nami was "Vivo".
export function StatusBadge({ status, t }: { status: CharacterStatus; t: Dictionary }) {
  const tone =
    status === "Alive"
      ? "bg-success-bg text-success"
      : status === "Deceased"
        ? "bg-danger-bg text-danger"
        : "bg-warning-bg text-warning";

  return (
    <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${tone}`}>
      {t.status[status]}
    </span>
  );
}
