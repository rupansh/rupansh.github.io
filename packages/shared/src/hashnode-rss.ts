import type { HashnodePostDetail, HashnodePostSummary } from "./events.ts";

function decodeXmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'");
}

function unwrapCdata(raw: string): string {
  const trimmed = raw.trim();
  const cdata = /^<!\[CDATA\[([\s\S]*?)\]\]>$/.exec(trimmed);
  if (cdata) return cdata[1]!;
  return decodeXmlEntities(trimmed);
}

function extractTag(block: string, tagName: string): string | null {
  const re = new RegExp(`<${tagName}(?:\\s[^>]*)?>([\\s\\S]*?)</${tagName}>`, "i");
  const match = re.exec(block);
  return match ? unwrapCdata(match[1]!) : null;
}

function extractAllTags(block: string, tagName: string): string[] {
  const re = new RegExp(`<${tagName}(?:\\s[^>]*)?>([\\s\\S]*?)</${tagName}>`, "gi");
  const out: string[] = [];
  let match: RegExpExecArray | null;
  while ((match = re.exec(block)) !== null) {
    const val = unwrapCdata(match[1]!).trim();
    if (val) out.push(val);
  }
  return out;
}

function extractEnclosureUrl(block: string): string | null {
  const match = /<enclosure\b[^>]*\burl=["']([^"']+)["'][^>]*\/?>/i.exec(block);
  return match ? decodeXmlEntities(match[1]!) : null;
}

function extractSlugFromUrl(url: string, fallback: string): string {
  try {
    const pathname = new URL(url).pathname.replace(/^\/+|\/+$/g, "");
    const parts = pathname.split("/").filter(Boolean);
    return parts[parts.length - 1] ?? fallback;
  } catch {
    return fallback;
  }
}

function estimateReadTimeMinutes(html: string): number {
  const plain = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!plain) return 1;
  const words = plain.split(" ").length;
  return Math.max(1, Math.ceil(words / 220));
}

/**
 * Parses a Hashnode publication's `/rss.xml` feed into typed post details
 * (including full `<content:encoded>` HTML, cover image, tags, and read time).
 */
export function parseHashnodeRss(xml: string): HashnodePostDetail[] {
  const itemRe = /<item\b[^>]*>([\s\S]*?)<\/item>/gi;
  const posts: HashnodePostDetail[] = [];
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = itemRe.exec(xml)) !== null) {
    idx += 1;
    const block = match[1]!;
    const title = extractTag(block, "title") ?? "";
    const url = extractTag(block, "link") ?? "";
    const guid = extractTag(block, "guid") ?? url ?? `post-${idx}`;
    const slug = extractSlugFromUrl(url, `post-${idx}`);
    const brief = extractTag(block, "description") ?? "";
    const pubDateRaw = extractTag(block, "pubDate") ?? "";
    const parsedDate = Date.parse(pubDateRaw);
    const publishedAt = Number.isNaN(parsedDate)
      ? new Date().toISOString()
      : new Date(parsedDate).toISOString();
    const contentHtml = extractTag(block, "content:encoded") ?? "";
    const coverImageUrl = extractEnclosureUrl(block);
    const tags = extractAllTags(block, "category");

    posts.push({
      id: guid,
      slug,
      title,
      brief,
      publishedAt,
      readTimeInMinutes: estimateReadTimeMinutes(contentHtml || brief),
      url,
      coverImageUrl,
      tags,
      contentHtml,
    });
  }

  return posts;
}

export function toHashnodeSummary(post: HashnodePostDetail): HashnodePostSummary {
  const { contentHtml: _omit, ...summary } = post;
  void _omit;
  return summary;
}
