import type { WikiMapItem } from "@/types/wiki";

const API_URL = process.env.NEXT_PUBLIC_API_URL;

export async function getMap(): Promise<WikiMapItem[]> {
  const response = await fetch(`${API_URL}/wiki/map`);

  if (!response.ok) {
    throw new Error(`GET /wiki/map failed with ${response.status}`);
  }

  return response.json();
}
