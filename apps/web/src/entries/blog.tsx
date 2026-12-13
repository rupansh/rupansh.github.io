import {
  createEffect,
  createMemo,
  createResource,
  createSignal,
  For,
  onCleanup,
  onMount,
  Show,
} from "solid-js";
import { render } from "solid-js/web";
import { HudShell } from "../components/HudShell.tsx";
import { fetchBlogPost, fetchBlogPosts, HASHNODE_HOST } from "../lib/worker-client.ts";
import "../styles/main.scss";
import "../styles/blog.scss";

interface HeadingRef {
  id: string;
  text: string;
  level: 2 | 3;
}

function readSlugFromUrl(): string | null {
  return new URLSearchParams(window.location.search).get("post");
}

function formatIsoDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "----.--.--";
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}.${m}.${day}`;
}

function padIndex(idx: number): string {
  return String(idx + 1).padStart(2, "0");
}

/**
 * Strips any unsafe executable tags/handlers from mirrored HTML and extracts
 * h2/h3 headings for the reader's live section index.
 */
function prepareArticleHtml(rawHtml: string): { html: string; headings: HeadingRef[] } {
  const doc = new DOMParser().parseFromString(rawHtml, "text/html");

  for (const el of doc.querySelectorAll("script, iframe, object, embed, style")) {
    el.remove();
  }
  for (const el of doc.querySelectorAll("*")) {
    for (const attr of Array.from(el.attributes)) {
      if (attr.name.toLowerCase().startsWith("on")) {
        el.removeAttribute(attr.name);
      }
    }
    if (el.tagName === "A") {
      const href = el.getAttribute("href") ?? "";
      if (/^\s*javascript:/i.test(href)) {
        el.removeAttribute("href");
      } else if (/^https?:\/\//i.test(href)) {
        el.setAttribute("target", "_blank");
        el.setAttribute("rel", "noopener noreferrer");
      }
    }
    if (el.tagName === "IMG") {
      el.setAttribute("loading", "lazy");
      el.setAttribute("decoding", "async");
    }
  }

  const headings: HeadingRef[] = [];
  let hIdx = 0;
  for (const h of doc.querySelectorAll("h2, h3")) {
    const text = (h.textContent ?? "").trim();
    if (!text) continue;
    hIdx += 1;
    let id = h.getAttribute("id");
    if (!id) {
      id = `sec-${hIdx}`;
      h.setAttribute("id", id);
    }
    headings.push({
      id,
      text,
      level: h.tagName === "H2" ? 2 : 3,
    });
  }

  return { html: doc.body.innerHTML, headings };
}

function BlogApp() {
  const [activeSlug, setActiveSlug] = createSignal<string | null>(readSlugFromUrl());
  const [activeTag, setActiveTag] = createSignal<string>("ALL");
  const [query, setQuery] = createSignal<string>("");
  const [readProgress, setReadProgress] = createSignal<number>(0);

  const [posts] = createResource(fetchBlogPosts);
  const [activePost] = createResource(activeSlug, (slug) => fetchBlogPost(slug));

  const hashnodeOrigin = `https://${HASHNODE_HOST}`;

  const allTags = createMemo(() => {
    const set = new Set<string>();
    for (const p of posts() ?? []) {
      for (const tag of p.tags) {
        set.add(tag);
      }
    }
    return ["ALL", ...Array.from(set)];
  });

  const filteredPosts = createMemo(() => {
    const list = posts() ?? [];
    const tag = activeTag();
    const q = query().trim().toLowerCase();
    return list.filter((p) => {
      if (tag !== "ALL" && !p.tags.includes(tag)) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.brief.toLowerCase().includes(q) ||
        p.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  });

  const preparedArticle = createMemo(() => {
    const post = activePost();
    if (!post) return null;
    return prepareArticleHtml(post.contentHtml);
  });

  // The archive and the reader swap in place: start the new view at its top, with keyboard focus on it.
  const resetView = () => {
    window.scrollTo({ top: 0, behavior: "auto" });
    document.getElementById("main")?.focus({ preventScroll: true });
  };

  const navigateSlug = (slug: string | null) => {
    const url = new URL(window.location.href);
    if (slug) {
      url.searchParams.set("post", slug);
    } else {
      url.searchParams.delete("post");
    }
    window.history.pushState({}, "", url);
    setActiveSlug(slug);
    resetView();
  };

  createEffect(() => {
    const post = activePost();
    if (activeSlug() && post) {
      document.title = `${post.title} // Blog // Rupansh Sekar`;
    } else {
      document.title = "Blog // Rupansh Sekar";
    }
  });

  onMount(() => {
    const onPopState = () => {
      setActiveSlug(readSlugFromUrl());
      resetView();
    };
    const onScroll = () => {
      const docEl = document.documentElement;
      const maxScroll = Math.max(1, docEl.scrollHeight - window.innerHeight);
      const pct = Math.min(100, Math.max(0, Math.round((window.scrollY / maxScroll) * 100)));
      setReadProgress(pct);
    };

    window.addEventListener("popstate", onPopState);
    window.addEventListener("scroll", onScroll, { passive: true });
    onCleanup(() => {
      window.removeEventListener("popstate", onPopState);
      window.removeEventListener("scroll", onScroll);
    });
  });

  const feedStatus = () => {
    if (posts.loading) return "SYNCING";
    if (posts.error) return "OFFLINE";
    return "SYNCED";
  };

  return (
    <HudShell activePage="blog" fullBleed>
      <div class="blog-console">
        <div class="blog-ruler-top" aria-hidden="true" />
        <div class="blog-ruler-left" aria-hidden="true" />

        {/* Top Dense NERV Hazard & Telemetry Rail */}
        <header class="blog-rail">
          <div class="blog-rail__hazard" aria-hidden="true" />
          <div class="blog-rail__bar">
            <h1 class="blog-rail__stamp">
              <span lang="ja">記録保管</span> // BLOG
            </h1>
            <span class="blog-rail__cell">
              STATUS: <b data-error={Boolean(posts.error)}>{feedStatus()}</b>
            </span>
            <span class="blog-rail__cell">
              RECORDS: <b>{String((posts() ?? []).length).padStart(2, "0")}</b>
            </span>
            <span class="blog-rail__cell">
              MODE: <b>{activeSlug() ? "READER" : "INDEX"}</b>
            </span>
            <span class="blog-rail__cell blog-rail__cell--wide">
              SOURCE:{" "}
              <a href={hashnodeOrigin} target="_blank" rel="noopener noreferrer">
                {HASHNODE_HOST.toUpperCase()} ↗
              </a>
            </span>
            <span class="blog-rail__jp" aria-hidden="true">
              立入禁止
            </span>
          </div>
        </header>

        <Show
          when={activeSlug()}
          fallback={
            <div class="blog-archive">
              {/* Filter & Query Hardware Control Strip */}
              <div class="blog-toolbar" role="toolbar" aria-label="Archive controls">
                <div class="blog-toolbar__tags">
                  <span class="blog-toolbar__label">TAGS:</span>
                  <For each={allTags()}>
                    {(tag) => (
                      <button
                        type="button"
                        class="blog-btn"
                        data-active={activeTag() === tag}
                        aria-pressed={activeTag() === tag}
                        onClick={() => setActiveTag(tag)}
                      >
                        {tag.toUpperCase()}
                      </button>
                    )}
                  </For>
                </div>

                <div class="blog-toolbar__right">
                  <label class="blog-search">
                    <span>FILTER://</span>
                    <input
                      type="search"
                      value={query()}
                      onInput={(e) => setQuery(e.currentTarget.value)}
                      placeholder="..."
                      aria-label="Filter posts"
                    />
                  </label>
                  <a
                    class="blog-btn"
                    href={hashnodeOrigin}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    HASHNODE ↗
                  </a>
                </div>
              </div>

              {/* Archive Rack */}
              <section class="blog-rack" aria-label="Blog Archive">
                <div class="blog-rack__bar">
                  <span class="blog-rack__title">
                    <span class="blog-rack__led" data-on={!posts.loading && !posts.error} />
                    ARCHIVE INDEX // <span lang="ja">記事一覧</span>
                  </span>
                  <span class="blog-rack__count">
                    {filteredPosts().length} / {(posts() ?? []).length}
                  </span>
                </div>

                <Show when={posts.loading}>
                  <div class="blog-status" role="status">
                    SYNCING {HASHNODE_HOST.toUpperCase()}...
                  </div>
                </Show>

                <Show when={posts.error}>
                  <div class="blog-status blog-status--err" role="status">
                    <span>SIGNAL OFFLINE //</span>
                    <a href={hashnodeOrigin} target="_blank" rel="noopener noreferrer">
                      {HASHNODE_HOST.toUpperCase()} ↗
                    </a>
                  </div>
                </Show>

                <Show when={!posts.loading && !posts.error && filteredPosts().length === 0}>
                  <div class="blog-status" role="status">
                    0 RECORDS
                  </div>
                </Show>

                <Show when={!posts.loading && !posts.error && filteredPosts().length > 0}>
                  <div class="blog-list">
                    <For each={filteredPosts()}>
                      {(post, idx) => (
                        <article class="blog-entry">
                          <a
                            class="blog-entry__media"
                            // The title link below goes to the same record; this one is for pointers only.
                            aria-hidden="true"
                            tabindex="-1"
                            href={`?post=${encodeURIComponent(post.slug)}`}
                            onClick={(e) => {
                              e.preventDefault();
                              navigateSlug(post.slug);
                            }}
                          >
                            <Show
                              when={post.coverImageUrl}
                              fallback={
                                <div class="blog-entry__placeholder" aria-hidden="true">
                                  <span>LOG-{padIndex(idx())}</span>
                                </div>
                              }
                            >
                              {(imgUrl) => (
                                <img
                                  src={imgUrl()}
                                  alt={post.title}
                                  loading="lazy"
                                  decoding="async"
                                />
                              )}
                            </Show>
                          </a>

                          <div class="blog-entry__body">
                            <div class="blog-entry__meta">
                              <span class="blog-entry__id">LOG-{padIndex(idx())}</span>
                              <span class="blog-entry__date">
                                {formatIsoDate(post.publishedAt)}
                              </span>
                              <span class="blog-entry__read">{post.readTimeInMinutes} MIN</span>
                              <div class="blog-entry__tags">
                                <For each={post.tags}>
                                  {(tag) => <span class="blog-tag">{tag}</span>}
                                </For>
                              </div>
                            </div>

                            <h2 class="blog-entry__title">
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

                            <Show when={post.brief}>
                              <p class="blog-entry__brief">{post.brief}</p>
                            </Show>

                            <div class="blog-entry__actions">
                              <a
                                class="blog-btn blog-btn--primary"
                                href={`?post=${encodeURIComponent(post.slug)}`}
                                onClick={(e) => {
                                  e.preventDefault();
                                  navigateSlug(post.slug);
                                }}
                              >
                                OPEN RECORD →
                              </a>
                              <a
                                class="blog-btn"
                                href={post.url}
                                target="_blank"
                                rel="noopener noreferrer"
                              >
                                HASHNODE ↗
                              </a>
                            </div>
                          </div>
                        </article>
                      )}
                    </For>
                  </div>
                </Show>
              </section>
            </div>
          }
        >
          {/* Reader View */}
          <div class="blog-reader">
            <div class="blog-reader-bar">
              <button type="button" class="blog-btn" onClick={() => navigateSlug(null)}>
                ← ARCHIVE INDEX
              </button>

              <div
                class="blog-progress"
                role="progressbar"
                aria-label="Reading progress"
                aria-valuemin="0"
                aria-valuemax="100"
                aria-valuenow={readProgress()}
              >
                <span class="blog-progress__label">READ</span>
                <div class="blog-progress__track">
                  <div class="blog-progress__fill" style={{ width: `${readProgress()}%` }} />
                </div>
                <span class="blog-progress__pct">{readProgress()}%</span>
              </div>

              <Show when={activePost()}>
                {(post) => (
                  <a class="blog-btn" href={post().url} target="_blank" rel="noopener noreferrer">
                    HASHNODE ↗
                  </a>
                )}
              </Show>
            </div>

            <Show when={activePost.loading}>
              <div class="blog-rack">
                <div class="blog-status" role="status">
                  DECODING RECORD...
                </div>
              </div>
            </Show>

            <Show when={activePost.error || (!activePost.loading && !activePost())}>
              <div class="blog-rack">
                <div class="blog-status blog-status--err" role="status">
                  <span>RECORD NOT FOUND //</span>
                  <button type="button" class="blog-btn" onClick={() => navigateSlug(null)}>
                    RETURN TO INDEX
                  </button>
                </div>
              </div>
            </Show>

            <Show when={activePost()}>
              {(post) => (
                <div class="blog-reader-grid">
                  {/* Primary CRT Document Frame */}
                  <article class="blog-rack blog-doc">
                    <div class="blog-rack__bar">
                      <span class="blog-rack__title">
                        <span class="blog-rack__led" data-on="true" />
                        RECORD // {post().slug.toUpperCase()}
                      </span>
                      <span class="blog-rack__count">
                        {formatIsoDate(post().publishedAt)} · {post().readTimeInMinutes} MIN
                      </span>
                    </div>

                    <div class="blog-doc__inner">
                      <header class="blog-doc__head">
                        <div class="blog-entry__tags">
                          <For each={post().tags}>
                            {(tag) => <span class="blog-tag">{tag}</span>}
                          </For>
                        </div>
                        <h2 class="blog-doc__title">{post().title}</h2>
                        <div class="blog-doc__submeta">
                          <span>DATE: {formatIsoDate(post().publishedAt)}</span>
                          <span>READ: {post().readTimeInMinutes} MIN</span>
                          <a href={post().url} target="_blank" rel="noopener noreferrer">
                            SOURCE ↗
                          </a>
                        </div>
                      </header>

                      <Show
                        when={
                          post().coverImageUrl &&
                          !post().contentHtml.includes(post().coverImageUrl!)
                        }
                      >
                        <figure class="blog-doc__cover">
                          <img src={post().coverImageUrl!} alt={post().title} />
                        </figure>
                      </Show>

                      {/* Sanitized Hashnode publication HTML */}
                      {/* eslint-disable-next-line solid/no-innerhtml */}
                      <div class="blog-prose" innerHTML={preparedArticle()?.html ?? ""} />
                    </div>
                  </article>

                  {/* Right Technical Sidebar: Spec Table + Clickable Heading Index */}
                  <aside class="blog-sidebar" aria-label="Document telemetry and index">
                    <div class="blog-rack">
                      <div class="blog-rack__bar">
                        <span class="blog-rack__title">TELEMETRY // 情報</span>
                      </div>
                      <table class="blog-spec-table">
                        <tbody>
                          <tr>
                            <th>SLUG</th>
                            <td>{post().slug}</td>
                          </tr>
                          <tr>
                            <th>DATE</th>
                            <td>{formatIsoDate(post().publishedAt)}</td>
                          </tr>
                          <tr>
                            <th>READ</th>
                            <td>{post().readTimeInMinutes} MIN</td>
                          </tr>
                          <tr>
                            <th>HOST</th>
                            <td>{HASHNODE_HOST}</td>
                          </tr>
                        </tbody>
                      </table>
                    </div>

                    <Show when={(preparedArticle()?.headings.length ?? 0) > 0}>
                      <nav class="blog-rack blog-toc" aria-label="Article sections">
                        <div class="blog-rack__bar">
                          <span class="blog-rack__title">INDEX // 目次</span>
                          <span class="blog-rack__count">{preparedArticle()?.headings.length}</span>
                        </div>
                        <ul class="blog-toc__list">
                          <For each={preparedArticle()?.headings ?? []}>
                            {(h) => (
                              <li classList={{ "blog-toc__sub": h.level === 3 }}>
                                <a href={`#${h.id}`}>{h.text}</a>
                              </li>
                            )}
                          </For>
                        </ul>
                      </nav>
                    </Show>

                    <div class="blog-sidebar__actions">
                      <button
                        type="button"
                        class="blog-btn"
                        onClick={() =>
                          window.scrollTo({
                            top: 0,
                            behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
                              ? "auto"
                              : "smooth",
                          })
                        }
                      >
                        ↑ TOP
                      </button>
                      <button type="button" class="blog-btn" onClick={() => navigateSlug(null)}>
                        ← INDEX
                      </button>
                    </div>
                  </aside>
                </div>
              )}
            </Show>
          </div>
        </Show>
      </div>
    </HudShell>
  );
}

const root = document.getElementById("app");
if (root) {
  const dispose = render(() => <BlogApp />, root);
  if (import.meta.hot) {
    import.meta.hot.dispose(() => {
      dispose();
      root.innerHTML = "";
    });
  }
}
