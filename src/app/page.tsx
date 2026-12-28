import type { Metadata } from "next";
import { HomeRouteView } from "@/components/console/RouteViews";
import { buildHomeMetadata } from "@/lib/seo";

export function generateMetadata(): Metadata {
  return buildHomeMetadata();
}

export default function HomePage() {
  return <HomeRouteView />;
}
