import type { PlaceId } from "@/places/types";
import type { ViewModule } from "./view";
/** Every place with its own scene. A plot without one shows a house. */
export const views: Record<PlaceId, () => Promise<ViewModule>> = {
  "warung-pos": () => import("@/places/warung-pos/view").then((m) => m.view),
};
