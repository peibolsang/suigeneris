import type { RootContent } from "mdast";
import { toString } from "mdast-util-to-string";
import remarkGfm from "remark-gfm";
import remarkMdx from "remark-mdx";
import remarkParse from "remark-parse";
import remarkStringify from "remark-stringify";
import { unified } from "unified";
import { visit } from "unist-util-visit";

const parser = unified().use(remarkParse).use(remarkMdx).use(remarkGfm);
const writer = unified().use(remarkStringify).use(remarkGfm);

function convertBlock(node: RootContent): RootContent[] {
  if (node.type !== "mdxJsxFlowElement") return [node];
  if (node.name === "PullQuote") {
    return [{ type: "blockquote", children: node.children }];
  }
  if (node.name !== "ArticleImage") {
    throw new Error(`Unsupported article component: ${node.name}`);
  }

  const attributes = new Map<string, string>();
  for (const attr of node.attributes) {
    if (attr.type === "mdxJsxAttribute" && typeof attr.value === "string") {
      attributes.set(attr.name, attr.value);
    }
  }
  const url = attributes.get("src");
  if (!url) throw new Error("ArticleImage requires a literal src for Markdown");
  const caption = attributes.get("caption");
  const blocks: RootContent[] = [{
    type: "paragraph",
    children: [{ type: "image", url, alt: attributes.get("alt") ?? "" }],
  }];
  if (caption) {
    blocks.push({ type: "paragraph", children: [{ type: "text", value: caption }] });
  }
  return blocks;
}

export function convertArticle(source: string, canonical: string) {
  const tree = parser.parse(source);
  tree.children = tree.children.flatMap(convertBlock);
  visit(tree, (node) => {
    if (node.type === "link" || node.type === "definition") {
      node.url = new URL(node.url, canonical).href;
    }
  });
  return {
    markdown: writer.stringify(tree),
    text: tree.children.map((block) => toString(block)).join(" ").replace(/\s+/g, " ").trim(),
  };
}
