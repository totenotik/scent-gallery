import Image from "next/image";
import { ArrowUpRight } from "lucide-react";
export const collections = [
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
      aria-label="Коллекции CandleScience"
    >
      {collections.map(([key, title, href]) => (
        <a key={key} href={`/candlescience${href.slice(1)}`} data-tile={key}>
          <Image unoptimized fill alt="" src={`/collections/${key}-bg.webp`} loading="eager" fetchPriority="high" />
          <strong>{title}</strong>
          <ArrowUpRight aria-hidden />
        </a>
      ))}
    </section>
  );
}
