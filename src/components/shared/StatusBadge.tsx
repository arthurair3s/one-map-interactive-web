// Status comes from a closed backend enum and is deliberately not translated there
// (backend-planning.md §9.1) — the colour mapping is a frontend concern.
export function StatusBadge({ status }: { status: string }) {
  const tone =
    status === "Alive"
      ? "bg-success-bg text-success"
      : status === "Deceased"
        ? "bg-danger-bg text-danger"
        : "bg-warning-bg text-warning";

  return (
    <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${tone}`}>{status}</span>
  );
}
