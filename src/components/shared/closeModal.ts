/**
 * Closes a modal by replacing the URL with the plain map — `router.replace`, not
 * `router.back()`: closing should work the same way whether the reader clicked three
 * levels deep or landed straight on the deepest URL via a direct link/refresh, and only
 * the former has three real history entries to walk back through. Since ModalRouter
 * (src/components/map/ModalRouter.tsx) decides what to show purely from the current
 * pathname, replacing it directly closes every level in one call regardless of how the
 * reader got there — there's no `@modal` slot with its own history quirks to satisfy.
 *
 * Takes just the one method it needs from useRouter(), not the whole router type, so it
 * doesn't have to import Next's internal router type.
 */
export function closeModal(router: { replace: (href: string) => void }, mapHref: string) {
  router.replace(mapHref);
}
