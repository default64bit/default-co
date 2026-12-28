import type { Metadata } from "next";
import { ContactRouteView } from "@/components/console/RouteViews";
import { buildContactMetadata } from "@/lib/seo";

export function generateMetadata(): Metadata {
  return buildContactMetadata();
}

export default function ContactPage() {
  return <ContactRouteView />;
}
