import { getPaletteItems } from "@/db/queries/palette";

/**
 * The command palette's index, fetched once per visit when the page is idle
 * rather than inlined into every page. Cached with the home and model data.
 */
export async function GET() {
  return Response.json(await getPaletteItems());
}
