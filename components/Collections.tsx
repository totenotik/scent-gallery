import { ArrowUpRight } from "lucide-react";
import "@fontsource/manrope/700.css";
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
    <section
      className="collectionTiles"
      aria-label="Каталог ароматических масел"
    >
      {collections.map(([key, title, href]) => (
        <a key={key} href={`/candlescience${href.slice(1)}`} data-tile={key}>
          <span
            aria-hidden
            style={{ backgroundImage: "url(/collections/" + key + "-bg.webp)" }}
          />
          <strong>{title}</strong>
          <ArrowUpRight aria-hidden />
        </a>
      ))}
    </section>
  );
}
