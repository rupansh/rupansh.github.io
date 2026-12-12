import { createResource, createSignal, For, onCleanup, onMount, Show } from "solid-js";
import { render } from "solid-js/web";
import { HudShell } from "../components/HudShell.tsx";
import { fetchBlogPost, fetchBlogPosts } from "../lib/worker-client.ts";
import "../styles/main.scss";
import "../styles/pages.scss";

function readSlugFromUrl(): string | null {
  return new URLSearchParams(window.location.search).get("post");
}

function BlogApp() {
  const [activeSlug, setActiveSlug] = createSignal<string | null>(readSlugFromUrl());
  const [posts] = createResource(fetchBlogPosts);
  const [activePost] = createResource(activeSlug, (slug) => fetchBlogPost(slug));

  const navigateSlug = (slug: string | null) => {
    const url = new URL(window.location.href);
    if (slug) {
      url.searchParams.set("post", slug);
    } else {
      url.searchParams.delete("post");
    }
    window.history.pushState({}, "", url);
    setActiveSlug(slug);
  };

  onMount(() => {
    const onPopState = () => setActiveSlug(readSlugFromUrl());
    window.addEventListener("popstate", onPopState);
    onCleanup(() => window.removeEventListener("popstate", onPopState));
  });

  return (
    <HudShell activePage="blog">
      <header class="page-header">
        <h1 class="display-title">04 // Transmission Logs (Blog)</h1>
        <p>
          Mirrored live from{" "}
          <a href="https://rupansh.hashnode.dev/" target="_blank" rel="noreferrer">
            rupansh.hashnode.dev
          </a>{" "}
          via the Hashnode GraphQL API.
        </p>
      </header>

      <Show
        when={activeSlug()}
        fallback={
          <section class="blog-list">
            <Show when={posts.loading}>
              <div class="magi-frame dossier-card">SYNCING HASHNODE FEED...</div>
            </Show>
            <Show when={posts.error}>
              <div class="magi-frame dossier-card">
                FEED OFFLINE — VISIT{" "}
                <a href="https://rupansh.hashnode.dev/" target="_blank" rel="noreferrer">
                  RUPANSH.HASHNODE.DEV
                </a>
              </div>
            </Show>
            <For each={posts() ?? []}>
              {(post) => (
                <article class="magi-frame dossier-card">
                  <h2>
                    <a
                      href={`?post=${encodeURIComponent(post.slug)}`}
                      onClick={(e) => {
                        e.preventDefault();
                        navigateSlug(post.slug);
                      }}
                    >
                      {post.title}
                    </a>
                  </h2>
                  <p>{post.brief}</p>
                  <p>
                    {new Date(post.publishedAt).toLocaleDateString()} · {post.readTimeInMinutes} min
                    read
                  </p>
                </article>
              )}
            </For>
          </section>
        }
      >
        <section>
          <p>
            <a
              href="/blog/"
              onClick={(e) => {
                e.preventDefault();
                navigateSlug(null);
              }}
            >
              ← BACK TO ALL LOGS
            </a>
          </p>
          <Show when={activePost.loading}>
            <div class="magi-frame dossier-card">DECODING TRANSMISSION...</div>
          </Show>
          <Show when={activePost()}>
            {(post) => (
              <article class="magi-frame blog-article">
                <h2 class="display-title">{post().title}</h2>
                <p>
                  <a href={post().url} target="_blank" rel="noreferrer">
                    Original on Hashnode ↗
                  </a>
                </p>
                {/* Hashnode sanitized publication HTML */}
                {/* eslint-disable-next-line solid/no-innerhtml */}
                <div innerHTML={post().contentHtml} />
              </article>
            )}
          </Show>
        </section>
      </Show>
    </HudShell>
  );
}

const root = document.getElementById("app");
if (root) {
  render(() => <BlogApp />, root);
}
