import rehypeShiki from "@shikijs/rehype";
import { cacheLife } from "next/cache";
import { MarkdownAsync, type Components } from "react-markdown";
import remarkGfm from "remark-gfm";

import { datasheetTheme, SHIKI_LANGS } from "@/lib/shiki-theme";

const COMPONENTS: Components = {
  // Links from model output: never pass referrer or ranking signals.
  a: ({ href, children }) => (
    <a href={href} rel="nofollow ugc noopener noreferrer">
      {children}
    </a>
  ),
  // Never load remote images from an output; show what they were.
  img: ({ alt }) => <span className="text-muted">[image{alt ? `: ${alt}` : ""}]</span>,
};

/**
 * One model output, rendered on the server: markdown to React elements (raw
 * HTML in the output is shown as text, not rendered) with code highlighted
 * by Shiki. Cached by its props: the same output always renders the same,
 * and the cache scope also lets the pipeline read the clock while prerendering.
 */
export async function OutputMarkdown({ source, format }: { source: string; format: string }) {
  "use cache";
  cacheLife("max");

  if (format === "image_url") {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- captured images come from many hosts; next/image needs each one configured
      <img src={source} alt="Generated image" loading="lazy" className="w-full border border-rule" />
    );
  }

  const markdown = format === "code" ? `\`\`\`\n${source.replace(/\n$/, "")}\n\`\`\`` : source;

  return (
    <div className="output-prose">
      <MarkdownAsync
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[
          [
            rehypeShiki,
            {
              theme: datasheetTheme,
              langs: [...SHIKI_LANGS],
              defaultLanguage: "text",
              fallbackLanguage: "text",
            },
          ],
        ]}
        components={COMPONENTS}
      >
        {markdown}
      </MarkdownAsync>
    </div>
  );
}
