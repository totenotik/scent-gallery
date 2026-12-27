import { NoteIcons } from "../_reading/NoteIcons";
import { catalog } from "@/app/storefrontCatalog";
import "./pine.css";
import Link from "next/link";
import Image from "next/image";
import { materials } from "../materials";
import { Cover } from "../_reading/Cover";
import { Reading, Questions, articleMetadata } from "../_reading/Reading";
import { Panels } from "../_reading/Panels";

const item = materials.pine;
export const metadata = articleMetadata(item);
export default function Article({
  searchParams,
}: PageProps<"/guide/hvojnye-aromaty-candlescience">) {
  const spruce = catalog().products.find(
    (p) => p.visible && p.product_id === "ba00fbaf-1207-54c7-a0e3-d62c491f2b6a",
  )?.cover;
  return (
    <Reading item={item} searchParams={searchParams}>
      <p>
        «Пахнет ёлкой» может означать две разные вещи. Одни вспоминают, как
        растёрли иголки между пальцами. Другие — как вошли в комнату, где рядом
        с ёлкой стоит тарелка имбирного печенья. Для первого впечатления
        попробуйте{" "}
        <Link
          prefetch={false}
          href="/oils/ba00fbaf-1207-54c7-a0e3-d62c491f2b6a"
        >
          Голубую Ель
        </Link>
        , для второго —{" "}
        <Link
          prefetch={false}
          href="/oils/bda460b3-6ca4-5be0-a928-d667deaea426"
        >
          Рождественский Очаг
        </Link>
        .
      </p>
      <div className="guideIntro">
        <Cover item={item} priority />
        <div>
          <h2>Как отличить две хвойные свечи</h2>
          <p>
            Сначала сравните свежую ветку и пряную хвою на бумаге. Затем
            проверьте, что останется от каждого впечатления в воске.
          </p>
          <a className="cta pineJump" href="#tool-2">
            Выбрать характер ↓
          </a>
        </div>
      </div>
      <h2>Где в пирамиде искать хвою</h2>
      <p>
        У Blue Spruce эвкалипт и мята дают ощущение прохлады ещё до того, как вы
        различите еловую ветку. В середине к ели добавляется мох, а в основании
        — кедр и амбра. Если хочется запаха зимнего леса, обратите внимание,
        насколько легко за этой прохладой вы узнаёте дерево.
      </p>
      <p>
        У Christmas Hearth первыми в описании стоят корица, имбирь и
        апельсиновая цедра. Кипарис связывает пряности с сосной и пихтой. Чтобы
        заметить хвою, попробуйте на повторном вдохе выделить сухой запах
        древесины за корицей.
      </p>
      <figure className="visual">
        <Image
          unoptimized
          src="/images/guide/detail-2.webp"
          width="568"
          height="440"
          alt="Ель, мята и эвкалипт слева, сосна, корица и имбирь справа"
          loading="lazy"
        />
        <figcaption>
          Слева собраны ассоциации Blue Spruce, справа — Christmas Hearth.
          Пирамида описывает впечатление от запаха и не раскрывает рецептуру.
        </figcaption>
      </figure>
      <div className="frame use pineNotes">
        <table>
          <thead>
            <tr>
              <th scope="col">Ноты</th>
              <th scope="col">Голубая Ель</th>
              <th scope="col">Рождественский Очаг</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Верхние</td>
              <td>
                <NoteIcons notes={["n001", "n002"]} />
                Эвкалипт, мята
              </td>
              <td>
                <NoteIcons notes={["n009", "n010", "n008"]} />
                Корица, имбирь, апельсиновая цедра
              </td>
            </tr>
            <tr>
              <td>Средние</td>
              <td>
                <NoteIcons notes={["n003", "n004", "n005"]} />
                Ель, мох, вечнозелёные растения
              </td>
              <td>
                <NoteIcons notes={["n012", "n011"]} />
                Гвоздика, кипарис
              </td>
            </tr>
            <tr>
              <td>Базовые</td>
              <td>
                <NoteIcons notes={["n006", "n007"]} />
                Кедр, амбра
              </td>
              <td>
                <NoteIcons notes={["n013", "n014"]} />
                Сосна, пихта
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <h2 id="tool-2">Какую свечу вы хотите сделать?</h2>
      <Panels
        art={
          <div className="pineScenes">
            <Image
              src={spruce ? `/media/${spruce}?w=324` : item.cover}
              alt="Голубая Ель"
              width={324}
              height={405}
              loading="lazy"
              unoptimized
            />
            <Image
              src="/images/guide/detail-2.webp"
              alt="Хвоя, корица и гвоздика в аромате «Рождественский Очаг»"
              width={568}
              height={440}
              loading="lazy"
              unoptimized
            />
          </div>
        }
      >
        <div>
          <h3>Хвоя после прогулки</h3>
          <p>
            Начните с «Голубой Ели». Выбирайте её для пробы, если вам важнее
            прохлада мяты и эвкалипта, чем запах пряностей.
          </p>
        </div>
        <div>
          <h3>Праздничная гостиная</h3>
          <p>
            Начните с «Рождественского Очага». Проверьте, как меняется
            впечатление от корицы, когда становятся заметны кипарис и пихта.
          </p>
        </div>
      </Panels>
      <h2>Что означает оценка 3 из 3</h2>
      <p>
        В обеих карточках CandleScience показатель Soy Performance равен 3 из 3.
        Это оценка производителя для соевого воска. По ней невозможно решить,
        какая из двух свечей сильнее пахнет в вашей комнате. Даже если обе
        удачно работают в воске, одна может казаться прохладной и резкой, а
        другая — более мягкой и плотной.
      </p>
      <h2 className="methodTitle">
        <svg
          aria-hidden="true"
          className="ico"
          width="24"
          height="24"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M4 3h7M5 3v15a2.5 2.5 0 0 0 5 0V3M5 12h5M14 3h7M15 3v15a2.5 2.5 0 0 0 5 0V3M15 9h5" />
        </svg>
        Сравнение вслепую за два подхода
      </h2>
      <ol>
        <li>
          Подпишите две бумажные полоски без запаха на обратной стороне.
          Нанесите каждый аромат на свою полоску и дайте им немного подсохнуть.
        </li>
        <li>
          Сначала найдите один ориентир в каждой пробе. Например, в какой легче
          представить мокрую ветку, а в какой — свежий разлом имбирного печенья?
          Запишите первое слово до чтения пирамиды.
        </li>
        <li>
          Отложите полоски отдельно друг от друга. Через 15 минут поменяйте
          порядок и повторите оценку. Это удобная точка сравнения, у нот нет
          обязательного расписания.
        </li>
        <li>
          Проверьте результат в двух одинаковых свечах по{" "}
          <Link prefetch={false} href="/guide/kak-vybrat-otdushku-dlya-svechi">
            методике пробной заливки
          </Link>
          . Если важна хвоя, отметьте, узнаётся ли она при горении без подсказки
          на этикетке.
        </li>
      </ol>
      <div role="note" className="testNotes">
        <h3>
          <svg
            aria-hidden="true"
            className="ico"
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M5 4h14v17H5zM8 2v4m4-4v4m4-4v4M8 10h8m-8 4h7m-7 4h4" />
          </svg>
          Для одной коллекции в двух форматах
        </h3>
        <p>
          Хотите выпустить свечу и диффузор с одним запахом? Для свечей у обоих
          ароматов рекомендовано 3–10%. Для своей диффузорной базы CandleScience
          одобряет Blue Spruce до 25%, а Christmas Hearth не одобряет. Подробнее
          о{" "}
          <Link prefetch={false} href="/guide/otdushka-dlya-diffuzora">
            проверке основы и сертификата IFRA
          </Link>
          .
        </p>
      </div>
      <h2>Что ещё стоит попробовать</h2>
      <Questions
        items={[
          [
            "Как выбрать хвойную отдушку без явной корицы?",
            [
              "Начните с Blue Spruce. В опубликованной пирамиде корица не указана. При ограничениях по конкретному веществу сверяйте декларацию аллергенов. Перечня нот для этого недостаточно.",
            ],
          ],
          [
            "Можно ли получить хвою с лёгким праздничным оттенком?",
            [
              "Попробуйте две полоски вместе. Держите Blue Spruce ближе, а Christmas Hearth отодвиньте, пока пряности не станут фоном. Так можно выбрать направление для ",
              {
                href: "/guide/kak-sravnit-sochetaniya-aromatov",
                label: "следующей пробы",
              },
              ", но расстояние между полосками не переводится в проценты.",
            ],
          ],
          [
            "Какая из двух отдушек меньше изменит цвет свечи?",
            [
              "У Blue Spruce в поле Vanillin Content указано 0%, у Christmas Hearth — 0,01–2%. По одному ванилину цвет предсказать нельзя. Оставьте рядом с пробами контрольный образец того же воска без отдушки и сравните оттенки при одинаковом свете.",
            ],
          ],
        ]}
      />

      <Link
        prefetch={false}
        className="cta"
        href="/oils/ba00fbaf-1207-54c7-a0e3-d62c491f2b6a"
      >
        Открыть «Голубую Ель» →
      </Link>
    </Reading>
  );
}
