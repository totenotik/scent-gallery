import { NearPicture } from "@/components/NearPicture";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight } from "lucide-react";
import { articleTitle, articlePath } from "../article";
import { materials } from "../materials";
import { ReadingRail } from "./ReadingRail";
import "./more.css";

// Only articles with a public route in the same release belong here.
const stories = {
  ...materials,
  bases: {
    path: articlePath,
    h1: articleTitle,
    cover: "/bases-diffuser.webp",
    category: "Основы и добавки",
  },
};
type Story = keyof typeof stories;
// First choice is the next practical step, even when it belongs to another topic.
const nextSteps: Record<Story, Story[]> = {
  candle: ["wax", "blotters", "pine"],
  wax: ["candle", "pine", "blotters", "diffuser"],
  pine: ["candle", "diffuser", "blotters"],
  blotters: ["pine", "wax", "candle"],
  diffuser: ["bases", "labels", "pine"],
  labels: ["candle", "diffuser", "blotters"],
  bases: ["diffuser", "labels", "blotters"],
};
function suggestions(path: string) {
  const keys = Object.keys(stories) as Story[];
  const current = keys.find((k) => stories[k].path === path);
  if (!current) return [];
  const topic = stories[current].category;
  const pool = Array.from(
    new Set([
      ...nextSteps[current],
      ...keys.filter((k) => stories[k].category === topic),
      ...keys,
    ]),
  ).filter((k) => stories[k].path !== path);
  const result = [];
  const seen = new Set<string>();
  while (pool.length && result.length < 6) {
    // After the handpicked links, mix topics before repeating one. Keep the order stable across visits.
    const i = nextSteps[current].includes(pool[0])
      ? 0
      : pool.findIndex((k) => !seen.has(stories[k].category));
    const [key] = pool.splice(Math.max(i, 0), 1);
    const item = stories[key];
    seen.add(item.category);
    result.push(item);
  }
  return result;
}
const sections = [
  ["Все товары", "/?catalog=1", "all-480"],
  ["Ароматические масла", "/?catalog=1&category=oils", "category-oils"],
  ["Основы и добавки", "/bases", "category-bases"],
];
export function GuideFooter({ path }: { path: string }) {
  const choices = suggestions(path);
  return (
    <div
      role="complementary"
      className="moreGuide"
      aria-label="Другие статьи и каталог"
    >
      {choices.length > 0 && (
        <ReadingRail>
          {choices.map(({ path, category, h1, cover }) => (
            <Link key={path} href={path} prefetch={false} className="storyCard">
              <span className="storyCrop">
                <NearPicture>
                  <Image
                    src={cover}
                    alt=""
                    width={320}
                    height={200}
                    sizes="(max-width: 600px) 78vw, 290px"
                    loading="lazy"
                  />
                </NearPicture>
              </span>
              <small>{category}</small>
              <h3>{h1}</h3>
              <span className="storyRead">Читать статью →</span>
            </Link>
          ))}
        </ReadingRail>
      )}
      <h2>Каталог SCENTORY</h2>
      <div className="shopTiles">
        {sections.map(([name, href, image]) => (
          <Link key={href} href={href} prefetch={false}>
            <Image
              src={"/collections/" + image + ".webp"}
              width={72}
              height={72}
              alt=""
              sizes="72px"
              loading="lazy"
            />
            <span>{name}</span>
            <ArrowRight size={18} aria-hidden />
          </Link>
        ))}
      </div>
    </div>
  );
}
