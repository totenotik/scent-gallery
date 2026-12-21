import Image from "next/image";

export function BrandBanner({ cover }: { cover?: string }) {
  if (!cover) return null;
  // Only replace the previous default. Keep edits from the banner manager.
  if (cover !== "82db0491-4afc-4aea-811d-50f820f457bf") {
    return <Image unoptimized src={"/media/" + cover} alt="Ароматические масла CandleScience"
      width={2172} height={724} loading="eager" fetchPriority="high" />;
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      className="tropicalCover"
      src="/banners/tropical.webp"
      srcSet="/banners/tropical-576.webp 576w, /banners/tropical-864.webp 864w, /banners/tropical-1206.webp 1206w, /banners/tropical.webp 2172w"
      sizes="(min-width: 1280px) 1204px, 94vw"
      alt="Тропические ароматы CandleScience — флаконы масел с манго, маракуйей и лаймом"
      width={2172}
      height={724}
      loading="eager"
      fetchPriority="high"
    />
  );
}
