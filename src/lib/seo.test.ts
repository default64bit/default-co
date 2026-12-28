import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  CONTACT,
  PORTFOLIOS,
  PROFILE,
  WORK_HISTORY,
  getPortfolioBySlug,
} from "@/content/site";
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
    const firstProject = PORTFOLIOS[0];
    const detail = buildPortfolioDetailMetadata(firstProject, baseUrl);

    expect(home.title).toContain("/Default");
    expect(home.alternates?.canonical).toBe("https://default.co/");
    expect(home.openGraph?.url).toBe("https://default.co/");
    expect(home.twitter).toMatchObject({ card: "summary_large_image" });

    expect(about.title).toContain("About");
    expect(about.alternates?.canonical).toBe("https://default.co/about");

    expect(work.title).toContain("Work History");
    expect(work.alternates?.canonical).toBe("https://default.co/work-history");

    expect(portfolios.title).toContain("Portfolios");
    expect(portfolios.alternates?.canonical).toBe("https://default.co/portfolios");

    expect(contact.title).toContain("Contact");
    expect(contact.alternates?.canonical).toBe("https://default.co/contact");

    expect(detail.title).toContain(firstProject.title);
    expect(detail.alternates?.canonical).toBe(
      `https://default.co/portfolios/${firstProject.slug}`,
    );
    expect(detail.openGraph?.title).toContain(firstProject.title);

    const titles = [home, about, work, portfolios, contact, detail].map((m) =>
      String(m.title),
    );
    expect(new Set(titles).size).toBe(titles.length);
  });

  it("builds valid Person and WebSite JSON-LD graph", () => {
    const jsonLd = buildJsonLd("https://default.co");
    expect(jsonLd["@context"]).toBe("https://schema.org");
    expect(Array.isArray(jsonLd["@graph"])).toBe(true);

    const person = jsonLd["@graph"].find((node) => node["@type"] === "Person");
    const website = jsonLd["@graph"].find((node) => node["@type"] === "WebSite");

    expect(person).toBeDefined();
    expect(person?.name).toBe("Kasra Keshvardoost");
    expect(person?.alternateName).toBe("/Default");
    expect(person?.url).toBe("https://default.co");
    expect(person?.sameAs).toEqual([CONTACT.githubUrl, CONTACT.linkedinUrl]);

    expect(website).toBeDefined();
    expect(website?.name).toBe("/Default — Kasra Keshvardoost");
    expect(website?.url).toBe("https://default.co");
  });
});

describe("Static content referential integrity", () => {
  it("provides unique URL-safe portfolio slugs and resolves them via lookup", () => {
    expect(PORTFOLIOS.length).toBeGreaterThanOrEqual(3);
    const slugs = PORTFOLIOS.map((item) => item.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const item of PORTFOLIOS) {
      expect(item.slug).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
      expect(item.title.length).toBeGreaterThan(0);
      expect(item.highlights.length).toBeGreaterThan(0);
      expect(item.stack.length).toBeGreaterThan(0);
      expect(getPortfolioBySlug(item.slug)).toEqual(item);
    }
    expect(getPortfolioBySlug("non-existent-slug")).toBeUndefined();
  });

  it("ships non-empty profile, work history, contact, and a valid static PDF CV asset", () => {
    expect(PROFILE.fullName).toBe("Kasra Keshvardoost");
    expect(PROFILE.brand).toBe("/Default");
    expect(PROFILE.skills.length).toBeGreaterThanOrEqual(4);
    expect(WORK_HISTORY.length).toBeGreaterThanOrEqual(3);
    expect(CONTACT.email).toContain("@");
    expect(CONTACT.githubUrl).toMatch(/^https:\/\//);
    expect(CONTACT.linkedinUrl).toMatch(/^https:\/\//);

    const pdfPath = path.join(process.cwd(), "public", PROFILE.cvPath.replace(/^\//, ""));
    expect(existsSync(pdfPath)).toBe(true);
    const header = readFileSync(pdfPath, "utf8").slice(0, 5);
    expect(header).toBe("%PDF-");
  });
});
