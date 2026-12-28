# SSG App Router routes inside a persistent Console layout

We represent each primary content section and portfolio item as a statically generated Next.js App Router route (`/`, `/about`, `/work-history`, `/portfolios`, `/portfolios/[slug]`, `/contact`) rendered inside a persistent **Console** shell in `layout.tsx`. This gives every section and project its own pre-rendered HTML, unique metadata, Open Graph tags, and `sitemap.xml` entry for SEO while keeping hardware state (**Power Switch**, **Signal Monitor**, **Text-Size Wheel**, **Thermal Printer**, and **Terminal History**) mounted continuously across navigations.

## Considered Options

- **Single `/` route with client-only state or URL hashes**: simpler terminal state management, rejected because it sacrifices per-section/per-project SEO metadata, crawlable URLs, and clean deep links.
