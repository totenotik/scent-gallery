import { canonicalStorefront } from "@/app/storefront-host";
import { SupportEmail } from "@/components/SupportEmail";
import { InfoPage } from "@/components/InfoPage";
import content from "./content.json";
export const metadata = {
  robots: { index: false, follow: true },
  title: "Политика конфиденциальности | SCENTORY",
  description:
    "Политика обработки персональных данных посетителей сайта scentory.ru.",
};
function links(text: string) {
  return text
    .split(/(https:\/\/scentory\.ru\/(?:privacy)?|\{supportEmail\})/g)
    .map((part, i) =>
      part === "{supportEmail}" ? <SupportEmail key={i} /> : i % 2 ? (
        <a key={i} href={part}>
          {part}
        </a>
      ) : (
        part
      ),
    );
}
export default async function Privacy({ searchParams }: PageProps<"/privacy">) {
  await canonicalStorefront("/privacy", searchParams);
  return (
    <InfoPage title="Политика конфиденциальности">
      {content.map((p, i) => {
        if (!i)
          return (
            <p key={i} className="legalIntro">
              {p}
            </p>
          );
        if (/^(1|2|3|6|7|8|9|10)\. /.test(p))
          return (
            <h2 className="legalHeading" key={i}>
              {p}
            </h2>
          );
        if (p.includes("\n"))
          return (
            <ul key={i}>
              {p.split("\n").map((line) => (
                <li key={line}>{links(line)}</li>
              ))}
            </ul>
          );
        return <p key={i}>{links(p)}</p>;
      })}
    </InfoPage>
  );
}
