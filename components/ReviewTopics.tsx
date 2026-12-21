import type { Product } from "@/lib/catalog";
import {
  TreePine,
  Trees,
  Wind,
  Blend,
  Bubbles,
  Palette,
  Scale,
  Gift,
  BottleWine,
  Snowflake,
  Flame,
  FlameKindling,
  Waves,
  Volume2,
  Cherry,
  Layers,
  Cookie,
  Croissant,
  Heart,
  Timer,
  Cloud,
  Coffee,
  Flower2,
  Leaf,
  Sparkles,
  Candy,
  Droplets,
  Apple,
  Bean,
  CircleAlert,
  Shell,
  Wine,
  SprayCan,
  type LucideIcon,
} from "lucide-react";

type Topic = [LucideIcon, string, number];
type Summary = [number, ...Topic[]];
const hot = "Сильная ароматоотдача при горении свечи";
const weak = "Слабая ароматоотдача при горении свечи";
const cold = "Сильный аромат незажжённой свечи";
const none = "При горении свечи аромат не ощущается";

// Snapshot of CandleScience's Customers Say filters. Each review can cover several topics.
const topics: Record<string, Summary> = {
  "blue-spruce": [
    55,
    [Wind, "Выраженный аромат", 36],
    [TreePine, "Похож на настоящую голубую ель", 36],
    [Trees, "Свежие сосновые ноты", 18],
    [Blend, "Хорошо сочетается с другими ароматами", 12],
    [Bubbles, "Хорошо раскрывается в мыле", 10],
    [Palette, "Слегка меняет цвет изделия", 7],
  ],
  "christmas-hearth": [
    187,
    [Scale, "Сбалансированный аромат", 112],
    [Gift, "Атмосфера Рождества", 90],
    [BottleWine, "Во флаконе пахнет резче", 81],
    [Snowflake, cold, 55],
    [Flame, hot, 50],
    [FlameKindling, weak, 33],
  ],
  "cashmere-plum": [
    190,
    [Waves, "Сильная ароматоотдача", 124],
    [Volume2, "Слишком насыщенный аромат", 107],
    [Cherry, "Приятная сладость сливы", 65],
    [Layers, "Подходит для разных изделий", 63],
    [Snowflake, "Хорошо ощущается в незажжённой свече", 51],
    [FlameKindling, weak, 29],
  ],
  "strudel-spice": [
    26,
    [Cloud, none, 20],
    [Cookie, "Тёплые сладкие пряности", 8],
    [Blend, "Хорошо сочетается с другими ароматами", 7],
    [Croissant, "Уютный аромат выпечки", 6],
    [Snowflake, cold, 6],
    [Flame, hot, 6],
  ],
  "amber-and-driftwood": [
    81,
    [BottleWine, "Во флаконе пахнет иначе", 54],
    [Cloud, none, 54],
    [Snowflake, "Приятный аромат незажжённой свечи", 42],
    [Heart, "Приятное сочетание нот", 31],
    [Flame, hot, 23],
    [Wind, "Слабая ароматоотдача в целом", 18],
  ],
  "black-cherry-merlot": [
    94,
    [Waves, "Сильная ароматоотдача", 68],
    [Wind, "Слабая ароматоотдача", 61],
    [Timer, "Со временем аромат слабеет", 56],
    [CircleAlert, "Упоминания головной боли", 54],
    [Cherry, "Фруктовые ноты вишни", 44],
    [BottleWine, "Напоминает сироп от кашля", 43],
  ],
  "black-currant-absinthe": [
    58,
    [Waves, "Сильная ароматоотдача", 32],
    [Volume2, "Интенсивность меняется", 25],
    [Blend, "Необычное сочетание нот", 15],
    [Cloud, "Не хватает характерных нот", 10],
    [Bubbles, "Хорошо раскрывается в воске и мыле", 8],
    [Leaf, "Сладость с пикантным оттенком", 8],
  ],
  "black-raspberry-vanilla": [
    51,
    [Flame, "Сильная ароматоотдача в свечах", 23],
    [Scale, "Гармоничное сочетание нот", 22],
    [Heart, "Нравится покупателям", 21],
    [Flower2, "Ваниль едва заметна", 17],
    [Timer, "В свечах аромат слабеет", 16],
    [Cherry, "Преобладает малина с кислинкой", 13],
  ],
  "brandied-pear": [
    40,
    [Bubbles, "Хорошо раскрывается в мыле", 25],
    [Leaf, "Подходит для осени", 22],
    [Layers, "Аромату не хватает глубины", 22],
    [Flame, "В свечах чувствуется запах гари", 20],
    [Apple, "Аромат сладкой груши", 20],
    [Wine, "Выраженные ноты бренди", 12],
  ],
  "caramel-popcorn": [
    28,
    [Timer, "Аромат долго сохраняется", 14],
    [Candy, "Похож на настоящий карамельный попкорн", 12],
    [Flame, "Сильный аромат до и во время горения свечи", 10],
    [Heart, "Один из любимых ароматов покупателей", 9],
    [Wind, "Быстро выветривается", 7],
    [FlameKindling, "Иногда слабо ощущается при горении свечи", 6],
  ],
  "coffee-shop": [
    109,
    [Bean, "Кофейные ноты почти не ощущаются", 78],
    [Coffee, "Атмосфера настоящей кофейни", 78],
    [Waves, "Сильная ароматоотдача", 68],
    [Candy, "Сладкие ноты карамели", 33],
    [Droplets, "Хорошо раскрывается в ароматическом воске", 21],
    [FlameKindling, weak, 20],
  ],
  "oakmoss-and-amber": [
    112,
    [Trees, "Древесный аромат с мужским характером", 71],
    [Layers, "Аромату не хватает глубины", 69],
    [BottleWine, "Иногда ощущается химический оттенок", 46],
    [Timer, "Хорошая ароматоотдача после выдержки свечи", 36],
    [Snowflake, cold, 34],
    [Flame, hot, 34],
  ],
  "pink-sugar-crystals": [
    95,
    [Waves, "Сильная ароматоотдача", 63],
    [Timer, "После выдержки свечи аромат слабеет", 55],
    [Blend, "Может потребоваться сочетание с другим ароматом", 51],
    [Heart, "Приятное сочетание нот", 37],
    [Candy, "Сладкий аромат, вызывающий ностальгию", 29],
    [Snowflake, "Приятный аромат незажжённой свечи", 22],
  ],
  "sel-de-mer": [
    49,
    [Wind, "Хорошая ароматоотдача", 30],
    [Shell, "Выраженный морской аромат", 29],
    [Bubbles, "Иногда напоминает мыло", 26],
    [Droplets, "Хочется более высокой концентрации", 16],
    [Sparkles, "Ощущение свежести и чистоты", 15],
    [Flame, "Хорошо ощущается до и во время горения свечи", 12],
  ],
  "spiced-honey-and-tonka": [
    92,
    [SprayCan, "Аромат кажется искусственным", 55],
    [Heart, "Тёплый сладкий мёд", 46],
    [Leaf, "Мёд заглушает ноты табака", 43],
    [Candy, "Слишком сладкий, приторный аромат", 29],
    [Flame, hot, 24],
    [Blend, "Хорошо сочетается с другими ароматами", 22],
  ],
  "white-oak-and-vanilla": [
    41,
    [Trees, "Древесные ноты и ваниль", 17],
    [Snowflake, cold, 15],
    [Flower2, "Ваниль едва заметна", 13],
    [FlameKindling, weak, 11],
    [BottleWine, "Сильный аромат во флаконе", 9],
    [Blend, "Хорошо сочетается с другими ароматами", 8],
  ],
};

export function ReviewTopics({ product }: { product: Product }) {
  const match = product.manufacturer?.match(
    /^https:\/\/www\.candlescience\.com\/fragrance\/([a-z0-9-]+)-fragrance-oil\/?(?:\?.*)?$/,
  );
  const summary = match && product.sections.includes("cs") && topics[match[1]];
  if (!summary) return null;
  const [total, ...rows] = summary;
  return (
    <section className="reviewTopics">
      <h2>На основе отзывов</h2>
      <a href={product.manufacturer} target="_blank" rel="noopener noreferrer">
        CandleScience ↗
      </a>
      <span> · Всего отзывов — {total}</span>
      <ul>
        {rows.map(([Icon, label, count]) => (
          <li key={label}>
            <Icon size={18} strokeWidth={1.7} aria-hidden />
            <span>{label}</span>
            <strong>{count}</strong>
            <div aria-hidden>
              <i style={{ width: (100 * count) / total + "%" }} />
            </div>
          </li>
        ))}
      </ul>
      <small>
        Число рядом со шкалой — количество отзывов по теме. Один отзыв может
        затрагивать несколько тем.
      </small>
    </section>
  );
}
