import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

test("literal image dimensions survive the MDX compiler's JavaScript blocking", async () => {
  const { compileMDX } = await import("next-mdx-remote/rsc");
  const { content } = await compileMDX({
    source: '<ArticleImage src="https://test.public.blob.vercel-storage.com/portrait.jpg" alt="Retrato completo" width="884" height="1152" />',
    components: {
      ArticleImage: (props: { src: string; alt: string; width?: string; height?: string }) => {
        assert.equal(props.width, "884");
        assert.equal(props.height, "1152");
        return createElement("img", props);
      },
    },
  });
  const html = renderToStaticMarkup(content);
  assert.match(html, /width="884"/);
  assert.match(html, /height="1152"/);
});
