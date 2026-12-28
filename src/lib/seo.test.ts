import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { PORTFOLIOS, PROFILE, WORK_HISTORY, getPortfolioBySlug } from "@/content/site";
import {
  buildAboutMetadata,
  buildContactMetadata,
  buildHomeMetadata,
  buildJsonLd,
  buildPortfolioDetailMetadata,
  buildPortfoliosMetadata,
  buildWorkHistoryMetadata,
  resolveSiteUrl,
} from "@/lib/seo";

describe("Static SEO & siteUrl resolution", () => {
  it("resolves NEXT_PUBLIC_SITE_URL first and strips trailing slashes", () => {
    expect(
      resolveSiteUrl({
        NEXT_PUBLIC_SITE_URL: "https://default.co///",
        VERCEL_PROJECT_PRODUCTION_URL: "default-co.vercel.app",
      }),
    ).toBe("https://default.co");
  });

  it("falls back to VERCEL_PROJECT_PRODUCTION_URL with https scheme", () => {
    expect(
      resolveSiteUrl({
        VERCEL_PROJECT_PRODUCTION_URL: "default-co-prod.vercel.app/",
      }),
    ).toBe("https://default-co-prod.vercel.app");
  });

  it("preserves explicit protocol on VERCEL_PROJECT_PRODUCTION_URL", () => {
    expect(
      resolveSiteUrl({
        VERCEL_PROJECT_PRODUCTION_URL: "https://custom.vercel.app",
      }),
    ).toBe("https://custom.vercel.app");
  });

  it("falls back to http://localhost:3000 when no URL env vars are set", () => {
    expect(resolveSiteUrl({})).toBe("http://localhost:3000");
  });

  it("builds unique per-route metadata with canonical, Open Graph, and Twitter fields", () => {
    const baseUrl = "https://default.co";
    const home = buildHomeMetadata(baseUrl);
    const about = buildAboutMetadata(baseUrl);
    const work = buildWorkHistoryMetadata(baseUrl);
    const portfolios = buildPortfoliosMetadata(baseUrl);
    const contact = buildContactMetadata(baseUrl);
    const sampleProject = {
      slug: "default-console",
      title: "/Default Hardware Console",
      tagline: "Retro-modern 3D interactive personal terminal backed by SSG routes.",
      year: "2026",
      status: "ACTIVE" as const,
      role: "Creator & Systems Engineer",
      summary: "Procedural Three.js console.",
      highlights: ["Hybrid orthographic PBR 3D chassis"],
      stack: ["Next.js 16"],
      metrics: [{ label: "Backend", value: "Zero" }],
    };
    const detail = buildPortfolioDetailMetadata(sampleProject, baseUrl);

    expect(home.title).toBe("/Default — Kasra Keshvardoost | Software Engineer");
    expect(home.alternates?.canonical).toBe("https://default.co/");
    expect(home.openGraph?.url).toBe("https://default.co/");
    expect(home.twitter).toMatchObject({ card: "summary_large_image" });

    expect(about.title).toBe("About — /Default | Kasra Keshvardoost");
    expect(about.alternates?.canonical).toBe("https://default.co/about");

    expect(work.title).toBe("Work History — /Default | Kasra Keshvardoost");
    expect(work.alternates?.canonical).toBe("https://default.co/work-history");

    expect(portfolios.title).toBe("Portfolios — /Default | Kasra Keshvardoost");
    expect(portfolios.alternates?.canonical).toBe("https://default.co/portfolios");

    expect(contact.title).toBe("Contact — /Default | Kasra Keshvardoost");
    expect(contact.alternates?.canonical).toBe("https://default.co/contact");

    expect(detail.title).toBe("/Default Hardware Console — Portfolios | /Default");
    expect(detail.alternates?.canonical).toBe(
      "https://default.co/portfolios/default-console",
    );
    expect(detail.openGraph?.title).toBe(
      "/Default Hardware Console — Portfolios | /Default",
    );
  });

  it("builds valid Person and WebSite JSON-LD graph", () => {
    const jsonLd = buildJsonLd("https://default.co");
    expect(jsonLd["@context"]).toBe("https://schema.org");

    const person = jsonLd["@graph"].find((node) => node["@type"] === "Person");
    const website = jsonLd["@graph"].find((node) => node["@type"] === "WebSite");

    expect(person).toMatchObject({
      "@type": "Person",
      name: "Kasra Keshvardoost",
      alternateName: "/Default",
      url: "https://default.co",
      email: "mailto:kasra@default.co",
      sameAs: [
        "https://github.com/default64bit",
        "https://linkedin.com/in/default64bit",
      ],
    });

    expect(website).toMatchObject({
      "@type": "WebSite",
      name: "/Default — Kasra Keshvardoost",
      url: "https://default.co",
    });
  });
});

describe("Static content referential integrity", () => {
  it("resolves known portfolio slugs and rejects unknown slugs", () => {
    expect(getPortfolioBySlug("default-console")?.title).toBe(
      "/Default Hardware Console",
    );
    expect(getPortfolioBySlug("pulse-cli-workbench")?.title).toBe(
      "Pulse CLI Workbench",
    );
    expect(getPortfolioBySlug("non-existent-slug")).toBeUndefined();

    const slugs = PORTFOLIOS.map((item) => item.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const slug of slugs) {
      expect(slug).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
    }
  });

  it("ships non-empty profile, work history, and a valid static PDF CV asset on disk", () => {
    expect(PROFILE.fullName).toBe("Kasra Keshvardoost");
    expect(PROFILE.brand).toBe("/Default");
    expect(WORK_HISTORY.length).toBeGreaterThanOrEqual(3);

    const pdfPath = path.join(process.cwd(), "public/cv/kasra-keshvardoost-cv.pdf");
    expect(existsSync(pdfPath)).toBe(true);
    expect(readFileSync(pdfPath, "utf8").slice(0, 5)).toBe("%PDF-");
  });
});
