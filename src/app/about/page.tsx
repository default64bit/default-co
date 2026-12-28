import type { Metadata } from "next";
import { AboutRouteView } from "@/components/console/RouteViews";
import { buildAboutMetadata } from "@/lib/seo";

export function generateMetadata(): Metadata {
  return buildAboutMetadata();
}

export default function AboutPage() {
  return <AboutRouteView />;
}
