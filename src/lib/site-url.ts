import type { Metadata } from "next";

/**
 * The public origin, for canonical URLs, the sitemap and share images.
 * SITE_URL wins (set it once the domain is final); on Vercel the production
 * domain is the fallback, so preview deployments still point at production.
 */
export const SITE_URL = (
  process.env.SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000")
).replace(/\/$/, "");

export const SITE_NAME = "AIforMe";

export const absoluteUrl = (path: string) => `${SITE_URL}${path}`;

/** The front page's share image (app/opengraph-image.tsx), for pages that set their own Open Graph fields. */
export const DEFAULT_OG_IMAGE = { url: "/opengraph-image", alt: "AIforMe: which AI model to use, task by task." };

/**
 * Title, description, canonical and the matching Open Graph and Twitter
 * fields. A segment's `openGraph` replaces its parent's wholesale, so every
 * page sets all of it through here. Share images come from the
 * opengraph-image files, except where `image` is passed.
 */
export function pageMetadata({
  title,
  description,
  path,
  absoluteTitle,
  image,
}: {
  title: string;
  description: string;
  path: string;
  absoluteTitle?: boolean;
  /** Leave out where an opengraph-image file in the segment applies (home, tasks). */
  image?: { url: string; alt: string };
}): Metadata {
  const fullTitle = absoluteTitle ? title : `${title} · ${SITE_NAME}`;
  const images = image ? [{ ...image, width: 1200, height: 630, type: "image/png" }] : undefined;
  return {
    title: absoluteTitle ? { absolute: title } : title,
    description,
    alternates: { canonical: path },
    openGraph: { title: fullTitle, description, url: path, siteName: SITE_NAME, type: "website", locale: "en_US", ...(images && { images }) },
    twitter: { card: "summary_large_image", title: fullTitle, description, ...(images && { images }) },
  };
}
