import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PortfolioDetailRouteView } from "@/components/console/RouteViews";
import { PORTFOLIOS, getPortfolioBySlug } from "@/content/site";
import { buildPortfolioDetailMetadata, buildPortfoliosMetadata } from "@/lib/seo";

export function generateStaticParams(): Array<{ slug: string }> {
  return PORTFOLIOS.map((project) => ({ slug: project.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const project = getPortfolioBySlug(slug);
  if (!project) {
    return buildPortfoliosMetadata();
  }
  return buildPortfolioDetailMetadata(project);
}

export default async function PortfolioDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const project = getPortfolioBySlug(slug);
  if (!project) {
    notFound();
  }
  return <PortfolioDetailRouteView slug={project.slug} />;
}
