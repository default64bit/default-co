import type { Metadata } from "next";
import { PortfoliosRouteView } from "@/components/console/RouteViews";
import { buildPortfoliosMetadata } from "@/lib/seo";

export function generateMetadata(): Metadata {
  return buildPortfoliosMetadata();
}

export default function PortfoliosPage() {
  return <PortfoliosRouteView />;
}
