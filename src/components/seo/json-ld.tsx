/**
 * Structured data for search engines and AI answers. The data is JSON, not HTML: every `<` is
 * written as <, so text from the catalog can never close the script tag (the approach in
 * node_modules/next/dist/docs/01-app/02-guides/json-ld.md). The one place besides the theme
 * script allowed to use dangerouslySetInnerHTML (.semgrep.yml).
 */
export function JsonLd({ data }: { data: object }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdText(data) }} />;
}

export function jsonLdText(data: object): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
