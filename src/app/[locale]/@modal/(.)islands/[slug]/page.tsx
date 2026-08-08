import { IslandModal } from "@/components/island/IslandModal";

// Intercepts /[locale]/islands/[slug] when navigated to from inside the app, so
// the island opens over the running map instead of replacing it.
export default async function InterceptedIsland({
  params,
}: PageProps<"/[locale]/islands/[slug]">) {
  const { slug } = await params;

  return <IslandModal slug={slug} />;
}
