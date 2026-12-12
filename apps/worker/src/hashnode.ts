import {
  type HashnodePostDetail,
  type HashnodePostSummary,
  parseHashnodeRss,
  toHashnodeSummary,
} from "@portfolio/shared";

async function fetchRssPosts(host: string): Promise<HashnodePostDetail[]> {
  const cleanHost = host.replace(/^https?:\/\//, "").replace(/\/+$/, "");
  const response = await fetch(`https://${cleanHost}/rss.xml`, {
    headers: { Accept: "application/rss+xml, application/xml, text/xml" },
  });

  if (!response.ok) {
    throw new Error(`Hashnode RSS error: ${response.status}`);
  }

  const xml = await response.text();
  return parseHashnodeRss(xml);
}

export async function fetchHashnodePosts(host: string, first = 20): Promise<HashnodePostSummary[]> {
  const posts = await fetchRssPosts(host);
  return posts.slice(0, first).map(toHashnodeSummary);
}

export async function fetchHashnodePostBySlug(
  host: string,
  slug: string,
): Promise<HashnodePostDetail | null> {
  const posts = await fetchRssPosts(host);
  return posts.find((p) => p.slug === slug) ?? null;
}
