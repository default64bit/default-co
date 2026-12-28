import { afterEach, describe, expect, it } from "vitest";
import { PORTFOLIOS } from "@/content/site";
import { generateMetadata as generateHomeMetadata } from "@/app/page";
import { generateMetadata as generateAboutMetadata } from "@/app/about/page";
import { generateMetadata as generateWorkMetadata } from "@/app/work-history/page";
import { generateMetadata as generatePortfoliosMetadata } from "@/app/portfolios/page";
import {
  generateMetadata as generatePortfolioDetailMetadata,
  generateStaticParams as generatePortfolioStaticParams,
} from "@/app/portfolios/[slug]/page";
import { generateMetadata as generateContactMetadata } from "@/app/contact/page";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";

describe("App Router SSG SEO & Metadata Exports", () => {
  const originalSiteUrl = process.env.NEXT_PUBLIC_SITE_URL;
  const originalVercelUrl = process.env.VERCEL_PROJECT_PRODUCTION_URL;

  afterEach(() => {
    if (originalSiteUrl === undefined) delete process.env.NEXT_PUBLIC_SITE_URL;
    else process.env.NEXT_PUBLIC_SITE_URL = originalSiteUrl;

    if (originalVercelUrl === undefined) delete process.env.VERCEL_PROJECT_PRODUCTION_URL;
    else process.env.VERCEL_PROJECT_PRODUCTION_URL = originalVercelUrl;
  });

  it("exports sitemap with every static route and every portfolio slug", () => {
    process.env.NEXT_PUBLIC_SITE_URL = "https://default.co";
    const entries = sitemap();
    const urls = entries.map((entry) => entry.url);

    expect(urls).toContain("https://default.co/");
    expect(urls).toContain("https://default.co/about");
    expect(urls).toContain("https://default.co/work-history");
    expect(urls).toContain("https://default.co/portfolios");
    expect(urls).toContain("https://default.co/contact");

    for (const project of PORTFOLIOS) {
      expect(urls).toContain(`https://default.co/portfolios/${project.slug}`);
    }
  });

  it("exports robots allowing indexing and pointing to sitemap.xml", () => {
    process.env.NEXT_PUBLIC_SITE_URL = "https://default.co";
    const config = robots();
    expect(config.sitemap).toBe("https://default.co/sitemap.xml");
    expect(config.rules).toMatchObject({ userAgent: "*", allow: "/" });
  });

  it("exports generateStaticParams covering every portfolio slug", () => {
    const params = generatePortfolioStaticParams();
    expect(params).toEqual(PORTFOLIOS.map((p) => ({ slug: p.slug })));
  });

  it("exports per-route generateMetadata with unique titles and canonical URLs", async () => {
    process.env.NEXT_PUBLIC_SITE_URL = "https://default.co";
    const first = PORTFOLIOS[0];

    const [home, about, work, portfolios, detail, contact] = await Promise.all([
      generateHomeMetadata(),
      generateAboutMetadata(),
      generateWorkMetadata(),
      generatePortfoliosMetadata(),
      generatePortfolioDetailMetadata({ params: Promise.resolve({ slug: first.slug }) }),
      generateContactMetadata(),
    ]);

    expect(home.alternates?.canonical).toBe("https://default.co/");
    expect(about.alternates?.canonical).toBe("https://default.co/about");
    expect(work.alternates?.canonical).toBe("https://default.co/work-history");
    expect(portfolios.alternates?.canonical).toBe("https://default.co/portfolios");
    expect(detail.alternates?.canonical).toBe(
      `https://default.co/portfolios/${first.slug}`,
    );
    expect(contact.alternates?.canonical).toBe("https://default.co/contact");

    const titles = [home, about, work, portfolios, detail, contact].map((m) =>
      String(m.title),
    );
    expect(new Set(titles).size).toBe(6);
  });
});
