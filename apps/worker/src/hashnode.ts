import type { HashnodePostDetail, HashnodePostSummary } from "@portfolio/shared";

const HASHNODE_GQL_ENDPOINT = "https://gql.hashnode.com/";

const LIST_POSTS_QUERY = `
  query ListPosts($host: String!, $first: Int!) {
    publication(host: $host) {
      posts(first: $first) {
        edges {
          node {
            id
            slug
            title
            brief
            publishedAt
            readTimeInMinutes
            url
            coverImage { url }
            tags { name }
          }
        }
      }
    }
  }
`;

const GET_POST_QUERY = `
  query GetPost($host: String!, $slug: String!) {
    publication(host: $host) {
      post(slug: $slug) {
        id
        slug
        title
        brief
        publishedAt
        readTimeInMinutes
        url
        coverImage { url }
        tags { name }
        content { html }
      }
    }
  }
`;

interface RawHashnodePost {
  id: string;
  slug: string;
  title: string;
  brief: string;
  publishedAt: string;
  readTimeInMinutes: number;
  url: string;
  coverImage?: { url: string } | null;
  tags?: Array<{ name: string }>;
  content?: { html: string };
}

function mapSummary(node: RawHashnodePost): HashnodePostSummary {
  return {
    id: node.id,
    slug: node.slug,
    title: node.title,
    brief: node.brief,
    publishedAt: node.publishedAt,
    readTimeInMinutes: node.readTimeInMinutes,
    url: node.url,
    coverImageUrl: node.coverImage?.url ?? null,
    tags: (node.tags ?? []).map((t) => t.name),
  };
}

export async function fetchHashnodePosts(host: string, first = 12): Promise<HashnodePostSummary[]> {
  const response = await fetch(HASHNODE_GQL_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      query: LIST_POSTS_QUERY,
      variables: { host, first },
    }),
  });

  if (!response.ok) {
    throw new Error(`Hashnode API error: ${response.status}`);
  }

  const json = (await response.json()) as {
    data?: { publication?: { posts?: { edges?: Array<{ node: RawHashnodePost }> } } };
  };
  const edges = json.data?.publication?.posts?.edges ?? [];
  return edges.map((e) => mapSummary(e.node));
}

export async function fetchHashnodePostBySlug(
  host: string,
  slug: string,
): Promise<HashnodePostDetail | null> {
  const response = await fetch(HASHNODE_GQL_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      query: GET_POST_QUERY,
      variables: { host, slug },
    }),
  });

  if (!response.ok) {
    throw new Error(`Hashnode API error: ${response.status}`);
  }

  const json = (await response.json()) as {
    data?: { publication?: { post?: RawHashnodePost | null } };
  };
  const node = json.data?.publication?.post;
  if (!node) return null;

  return {
    ...mapSummary(node),
    contentHtml: node.content?.html ?? "",
  };
}
