import { afterEach, describe, expect, it } from "vitest";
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

  it("exports sitemap with every static route and portfolio slug", () => {
    process.env.NEXT_PUBLIC_SITE_URL = "https://default.co";
    const urls = sitemap().map((entry) => entry.url);

    expect(urls).toEqual([
      "https://default.co/",
      "https://default.co/about",
      "https://default.co/work-history",
      "https://default.co/portfolios",
      "https://default.co/contact",
      "https://default.co/portfolios/default-console",
      "https://default.co/portfolios/pulse-cli-workbench",
      "https://default.co/portfolios/tactile-ui-kit",
      "https://default.co/portfolios/edge-static-forge",
    ]);
  });

  it("exports robots allowing indexing and pointing to sitemap.xml", () => {
    process.env.NEXT_PUBLIC_SITE_URL = "https://default.co";
    const config = robots();
    expect(config.sitemap).toBe("https://default.co/sitemap.xml");
    expect(config.rules).toMatchObject({ userAgent: "*", allow: "/" });
  });

  it("exports generateStaticParams covering all portfolio slugs", () => {
    expect(generatePortfolioStaticParams()).toEqual([
      { slug: "default-console" },
      { slug: "pulse-cli-workbench" },
      { slug: "tactile-ui-kit" },
      { slug: "edge-static-forge" },
    ]);
  });

  it("exports per-route generateMetadata with unique titles and canonical URLs", async () => {
    process.env.NEXT_PUBLIC_SITE_URL = "https://default.co";

    const [home, about, work, portfolios, detail, contact] = await Promise.all([
      generateHomeMetadata(),
      generateAboutMetadata(),
      generateWorkMetadata(),
      generatePortfoliosMetadata(),
      generatePortfolioDetailMetadata({
        params: Promise.resolve({ slug: "default-console" }),
      }),
      generateContactMetadata(),
    ]);

    expect(home.alternates?.canonical).toBe("https://default.co/");
    expect(about.alternates?.canonical).toBe("https://default.co/about");
    expect(work.alternates?.canonical).toBe("https://default.co/work-history");
    expect(portfolios.alternates?.canonical).toBe("https://default.co/portfolios");
    expect(detail.alternates?.canonical).toBe(
      "https://default.co/portfolios/default-console",
    );
    expect(contact.alternates?.canonical).toBe("https://default.co/contact");

    const titles = [home, about, work, portfolios, detail, contact].map((m) =>
      String(m.title),
    );
    expect(new Set(titles).size).toBe(6);
  });
});
