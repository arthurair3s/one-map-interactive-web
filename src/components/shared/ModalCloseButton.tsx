import { forwardRef } from "react";

/** Shared by IslandModal and CharacterModal — same close affordance (icon, focus
 *  target, aria-label) either way. Forwards the ref so each modal can autofocus it
 *  on mount without the modal owning the icon markup itself. */
export const ModalCloseButton = forwardRef<HTMLButtonElement, { label: string; onClick: () => void }>(
  function ModalCloseButton({ label, onClick }, ref) {
    return (
      <button
        ref={ref}
        type="button"
        onClick={onClick}
        aria-label={label}
        title={label}
        className="flex size-7 shrink-0 items-center justify-center rounded-md border border-border text-text-mute transition-colors duration-[120ms] hover:text-text"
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
          <line x1="18" y1="6" x2="6" y2="18" />
          <line x1="6" y1="6" x2="18" y2="18" />
        </svg>
      </button>
    );
  },
);
