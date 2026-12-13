import { NextResponse, type NextRequest } from "next/server";
import { markdownPath, prefersMarkdown } from "@/lib/markdown-negotiation";

export function proxy(request: NextRequest) {
  if (
    !["GET", "HEAD"].includes(request.method) ||
    request.headers.has("rsc") ||
    !/^\/(?:lecturas|populares|explorar|(?:articulos|categorias|explorar)\/[\w-]+)?$/.test(request.nextUrl.pathname) ||
    !prefersMarkdown(request.headers.get("accept") ?? "")
  ) {
    return NextResponse.next();
  }

  const url = request.nextUrl.clone();
  url.pathname = markdownPath(url.pathname);
  return NextResponse.rewrite(url);
}

export const config = {
  matcher: [{
    source: "/:path*",
    has: [{ type: "header", key: "accept", value: ".*[mM][aA][rR][kK][dD][oO][wW][nN].*" }],
  }],
};
