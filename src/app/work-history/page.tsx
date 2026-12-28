import type { Metadata } from "next";
import { WorkHistoryRouteView } from "@/components/console/RouteViews";
import { buildWorkHistoryMetadata } from "@/lib/seo";

export function generateMetadata(): Metadata {
  return buildWorkHistoryMetadata();
}

export default function WorkHistoryPage() {
  return <WorkHistoryRouteView />;
}
