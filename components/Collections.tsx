import { ArrowUpRight } from "lucide-react";
export const collections = [
  ["all", "Все ароматические масла", "/?catalog=1"],
  ["new", "Новинки", "/?group=new"],
  ["popular", "Популярное", "/?group=hit"],
  ["winter", "Зимние", "/?group=winter"],
  ["spring", "Весенние", "/?season=spring"],
  ["summer", "Летние", "/?season=summer"],
  ["autumn", "Осенние", "/?season=autumn"],
] as const;
export function Collections() {
  return (
    <>
      <link
        rel="preload"
        as="image"
        href="/collections/all-480.webp" media="(max-width: 1560px) and (min-width: 741px) and (max-resolution: 1dppx)"
        fetchPriority="high"
      />
      <section
        className="collectionTiles"
        aria-label="Каталог ароматических масел"
      >
        {collections.map(([key, title, href]) => (
          <a key={key} href={`/candlescience${href.slice(1)}`} data-tile={key}>
            <span
              aria-hidden
              style={{
                backgroundImage: "url(/collections/" + key + "-bg.webp)",
              }}
            />
            <strong>{title}</strong>
            <ArrowUpRight aria-hidden />
          </a>
        ))}
      </section>
    </>
  );
}
