type SearchArticle = {
  slug: string;
  title: string;
  excerpt: string;
  tags: readonly string[];
  categoryLabel: string | null;
  storyType: string;
  text: string;
};

function normalize(text: string) {
  return text.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

function words(text: string) {
  return new Set(normalize(text).split(" ").filter(Boolean));
}

export function createSearchIndex(articles: SearchArticle[]) {
  const index = articles.map((article) => ({
    article,
    title: words(article.title),
    tags: words([...article.tags, article.categoryLabel, article.storyType, article.slug].join(" ")),
    excerpt: words(article.excerpt),
    body: words(article.text),
  }));

  return (query: string) => {
    const terms = words(query);
    if (!terms.size) return [];
    return index.map(({ article, title, tags, excerpt, body }) => {
      let score = 0;
      for (const term of terms) {
        if (title.has(term)) score += 10;
        else if (tags.has(term)) score += 6;
        else if (excerpt.has(term)) score += 3;
        else if (body.has(term)) score += 1;
        else return null;
      }
      return { slug: article.slug, title: article.title, excerpt: article.excerpt, score };
    }).filter((hit) => hit !== null)
      .sort((a, b) => b.score - a.score)
      .slice(0, 10);
  };
}
