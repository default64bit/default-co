import type { Metadata } from "next";
import { CONTACT, PROFILE, type PortfolioItem } from "@/content/site";

export type SiteUrlEnv = Readonly<Record<string, string | undefined>>;

export function resolveSiteUrl(env: SiteUrlEnv = process.env): string {
  const explicit = env.NEXT_PUBLIC_SITE_URL?.trim();
  if (explicit) {
    return stripTrailingSlashes(explicit);
  }

  const vercelProd = env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (vercelProd) {
    const withProtocol = /^https?:\/\//i.test(vercelProd)
      ? vercelProd
      : `https://${vercelProd}`;
    return stripTrailingSlashes(withProtocol);
  }

  return "http://localhost:3000";
}

function stripTrailingSlashes(url: string): string {
  return url.replace(/\/+$/, "");
}

function canonicalUrl(baseUrl: string, pathname: string): string {
  const normalizedBase = stripTrailingSlashes(baseUrl);
  if (pathname === "/") {
    return `${normalizedBase}/`;
  }
  const normalizedPath = pathname.startsWith("/") ? pathname : `/${pathname}`;
  return `${normalizedBase}${normalizedPath}`;
}

function buildPageMetadata(options: {
  baseUrl: string;
  pathname: string;
  title: string;
  description: string;
}): Metadata {
  const url = canonicalUrl(options.baseUrl, options.pathname);
  return {
    title: options.title,
    description: options.description,
    alternates: {
      canonical: url,
    },
    openGraph: {
      type: "website",
      siteName: `${PROFILE.brand} — ${PROFILE.fullName}`,
      title: options.title,
      description: options.description,
      url,
    },
    twitter: {
      card: "summary_large_image",
      title: options.title,
      description: options.description,
    },
  };
}

export function buildRootMetadata(baseUrl: string = resolveSiteUrl()): Metadata {
  const siteUrl = stripTrailingSlashes(baseUrl);
  return {
    metadataBase: new URL(siteUrl),
    title: {
      default: `${PROFILE.brand} — ${PROFILE.fullName} | ${PROFILE.role}`,
      template: `%s`,
    },
    description: `${PROFILE.fullName} (${PROFILE.brand}) — ${PROFILE.tagline}`,
    applicationName: PROFILE.brand,
    authors: [{ name: PROFILE.fullName, url: siteUrl }],
    creator: PROFILE.fullName,
    keywords: [
      "Kasra Keshvardoost",
      "/Default",
      "default.co",
      "Software Engineer",
      "Frontend Engineer",
      "Interactive Portfolio",
      "3D Console",
      "TypeScript",
      "Next.js",
    ],
    openGraph: {
      type: "website",
      siteName: `${PROFILE.brand} — ${PROFILE.fullName}`,
      title: `${PROFILE.brand} — ${PROFILE.fullName} | ${PROFILE.role}`,
      description: PROFILE.tagline,
      url: `${siteUrl}/`,
    },
    twitter: {
      card: "summary_large_image",
      title: `${PROFILE.brand} — ${PROFILE.fullName} | ${PROFILE.role}`,
      description: PROFILE.tagline,
    },
  };
}

export function buildHomeMetadata(baseUrl: string = resolveSiteUrl()): Metadata {
  return buildPageMetadata({
    baseUrl,
    pathname: "/",
    title: `${PROFILE.brand} — ${PROFILE.fullName} | ${PROFILE.role}`,
    description: `${PROFILE.fullName} (${PROFILE.brand}) — ${PROFILE.tagline}`,
  });
}

export function buildAboutMetadata(baseUrl: string = resolveSiteUrl()): Metadata {
  return buildPageMetadata({
    baseUrl,
    pathname: "/about",
    title: `About — ${PROFILE.brand} | ${PROFILE.fullName}`,
    description: `System profile, engineering background, and core technical skills of ${PROFILE.fullName} (${PROFILE.brand}).`,
  });
}

export function buildWorkHistoryMetadata(baseUrl: string = resolveSiteUrl()): Metadata {
  return buildPageMetadata({
    baseUrl,
    pathname: "/work-history",
    title: `Work History — ${PROFILE.brand} | ${PROFILE.fullName}`,
    description: `Career timeline and engineering impact log for ${PROFILE.fullName} (${PROFILE.brand}).`,
  });
}

export function buildPortfoliosMetadata(baseUrl: string = resolveSiteUrl()): Metadata {
  return buildPageMetadata({
    baseUrl,
    pathname: "/portfolios",
    title: `Portfolios — ${PROFILE.brand} | ${PROFILE.fullName}`,
    description: `Selected software engineering projects, interactive systems, and open-source tools by ${PROFILE.fullName}.`,
  });
}

export function buildPortfolioDetailMetadata(
  project: PortfolioItem,
  baseUrl: string = resolveSiteUrl(),
): Metadata {
  return buildPageMetadata({
    baseUrl,
    pathname: `/portfolios/${project.slug}`,
    title: `${project.title} — Portfolios | ${PROFILE.brand}`,
    description: `${project.tagline} ${project.summary}`,
  });
}

export function buildContactMetadata(baseUrl: string = resolveSiteUrl()): Metadata {
  return buildPageMetadata({
    baseUrl,
    pathname: "/contact",
    title: `Contact — ${PROFILE.brand} | ${PROFILE.fullName}`,
    description: `Reach ${PROFILE.fullName} (${PROFILE.brand}) via email, GitHub, or LinkedIn. ${CONTACT.availability}.`,
  });
}

export interface JsonLdGraph {
  "@context": "https://schema.org";
  "@graph": Array<Record<string, unknown>>;
}

export function buildJsonLd(baseUrl: string = resolveSiteUrl()): JsonLdGraph {
  const siteUrl = stripTrailingSlashes(baseUrl);
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Person",
        "@id": `${siteUrl}/#person`,
        name: PROFILE.fullName,
        alternateName: PROFILE.brand,
        jobTitle: PROFILE.role,
        description: PROFILE.tagline,
        url: siteUrl,
        email: `mailto:${CONTACT.email}`,
        sameAs: [CONTACT.githubUrl, CONTACT.linkedinUrl],
      },
      {
        "@type": "WebSite",
        "@id": `${siteUrl}/#website`,
        name: `${PROFILE.brand} — ${PROFILE.fullName}`,
        url: siteUrl,
        description: PROFILE.tagline,
        publisher: {
          "@id": `${siteUrl}/#person`,
        },
      },
    ],
  };
}
