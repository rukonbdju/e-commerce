/** Structured data for search engines. */
export function JsonLd({ data }: { data: object }) {
  // Escaped so that text such as "</script>" in a product name cannot end the tag.
  const json = JSON.stringify(data).replaceAll('<', '\\u003c');
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />;
}
