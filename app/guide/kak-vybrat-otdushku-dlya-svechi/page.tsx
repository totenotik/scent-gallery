import Link from "next/link";
import Image from "next/image";
import { materials } from "../materials";
import { Cover } from "../_reading/Cover";
import { Reading, Questions, articleMetadata } from "../_reading/Reading";
import { Panels } from "../_reading/Panels";

import { catalog } from "@/app/storefrontCatalog";
import { pathOf } from "@/lib/catalog";
import "./candle.css";

function ScentTile({ id, children }: { id: string; children: string }) {
  const product = catalog().products.find(
    (p) => p.visible && p.product_id === id,
  );
  if (!product) return <>{children}</>;
  return (
    <Link className="scentTile" href={pathOf(product)} prefetch={false}>
      {product.cover && (
        <Image
          unoptimized
          loading="lazy"
          src={`/media/${product.cover}?w=96`}
          width={48}
          height={60}
          alt=""
        />
      )}
      <span>{children}</span>
    </Link>
  );
}

const item = materials.candle;
export const metadata = articleMetadata(item);
export default function Article({
  searchParams,
}: PageProps<"/guide/kak-vybrat-otdushku-dlya-svechi">) {
  return (
    <Reading item={item} searchParams={searchParams}>
      <p>
        Сначала представьте зажжённую свечу. Какой запах должен встретить вас у
        двери? Если хочется спелых фруктов с тёплой ванилью, попробуйте{" "}
        <Link
          prefetch={false}
          href="/oils/28a9fa31-bd3d-5b9b-a1a9-1a86e9bf9dda"
        >
          Кашемировую Сливу
        </Link>
        . Если важнее корица и запах румяного теста, начните со{" "}
        <Link
          prefetch={false}
          href="/oils/9285c9e4-cbe3-5e7a-9afc-7d10b819de3d"
        >
          Штруделя и Специй
        </Link>
        . В описании обоих ароматов есть ваниль, но впечатление от них разное.
      </p>
      <div className="guideIntro">
        <Cover item={item} priority />
        <div>
          <h2>С чего начать пробу</h2>
          <p>
            Выберите два контрастных аромата. Для сравнения сохраните один и тот
            же воск, размер стакана и фитиль.
          </p>
          <a href="#tool-1">Сравнить два этапа ↓</a>
        </div>
      </div>
      <h2>Выберите главный оттенок</h2>
      <p>
        Попробуйте сформулировать одно пожелание и одно ограничение. Например,
        «хочу фруктовую свечу, но без запаха конфет». Теперь в пирамиде полезно
        искать и то, что поддержит фрукт, и то, что может сделать его слишком
        сладким.
      </p>
      <figure className="visual">
        <Image
          unoptimized
          src="/images/guide/detail-1.webp"
          width="568"
          height="440"
          alt="Две пробные свечи в одинаковых стаканах рядом со сливой и штруделем"
          loading="lazy"
        />
        <figcaption>
          Слива и выпечка помогают представить разницу между двумя композициями.
          Фрукты и специи оставьте за пределами свечи.
        </figcaption>
      </figure>
      <div className="frame scentTable">
        <table>
          <thead>
            <tr>
              <th scope="col">Что хочется услышать</th>
              <th scope="col">Что попробовать</th>
              <th scope="col">Что оценить при горении</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Спелую сливу</td>
              <td>
                <ScentTile id="28a9fa31-bd3d-5b9b-a1a9-1a86e9bf9dda">
                  Кашемировая Слива
                </ScentTile>
              </td>
              <td>Узнаётся ли фрукт за сахаром и ванилью?</td>
            </tr>
            <tr>
              <td>Пряную выпечку</td>
              <td>
                <ScentTile id="9285c9e4-cbe3-5e7a-9afc-7d10b819de3d">
                  Штрудель и Специи
                </ScentTile>
              </td>
              <td>Остаётся ли запах корочки за корицей?</td>
            </tr>
            <tr>
              <td>Сухое дерево с ванилью</td>
              <td>
                <ScentTile id="9bc96afc-b4b9-52b1-b565-78b198dca08b">
                  Белый Дуб и Ваниль
                </ScentTile>
              </td>
              <td>Не выходит ли дымный оттенок на первый план?</td>
            </tr>
          </tbody>
        </table>
      </div>
      <h2>Что проверить до покупки</h2>
      <p>
        Откройте строку «Свечи» в карточке. Для Cashmere Plum и Strudel and
        Spice у CandleScience указан диапазон 3–10%. У воска есть собственные
        ограничения. Например, в карточке Golden Brands 464 на сайте
        CandleScience указаны разные значения для контейнерной и чайной свечи.
        Сначала определите формат изделия, затем сверяйте проценты.
      </p>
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
          Важна база расчёта
        </h3>
        <p>
          Документация на воск может указывать процент от его массы. Ограничения
          IFRA относятся к доле отдушки в готовом изделии. Для свечей в
          сертификатах этих ароматов смотрите категорию 12. Привести значения к
          одной базе поможет{" "}
          <Link prefetch={false} href="/guide/skolko-otdushki-na-100-g-voska">
            калькулятор отдушки
          </Link>
          .
        </p>
      </div>
      <h2 id="tool-1">Два способа оценить аромат</h2>
      <Panels
        art={
          <div className="candleStages">
            <Image
              unoptimized
              src="/images/guide/detail-1.webp"
              width={568}
              height={440}
              loading="lazy"
              alt="Незажжённая свеча в стеклянном стакане"
            />
            <Image
              unoptimized
              src={item.cover}
              width={636}
              height={795}
              loading="lazy"
              alt="Горящая свеча в стеклянном стакане"
            />
          </div>
        }
      >
        <div>
          <h3>До зажигания</h3>
          <p>
            Закройте глаза и оцените холодную свечу. Какое слово приходит
            первым? Если вы без подсказки узнали сливу, запишите это до теста
            горения.
          </p>
        </div>
        <div>
          <h3>При горении</h3>
          <p>
            Оцените запах в комнате на расстоянии от свечи. Сохранилась ли
            слива, когда начал плавиться воск? Не наклоняйтесь к пламени.
          </p>
        </div>
      </Panels>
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
        Как сравнить две пробные свечи
      </h2>
      <ol>
        <li>
          Подпишите два одинаковых стакана снизу буквами А и Б. Запишите
          соответствие в журнале, чтобы во время сравнения не подсказывало
          название.
        </li>
        <li>
          Возьмите один воск, одинаковые фитили и одинаковую допустимую
          дозировку. Если для вашей системы подходит 6% от массы воска, на
          каждые 100 г воска отвесьте 6 г одной отдушки. Во второй стакан пойдёт
          другая композиция.
        </li>
        <li>
          Соблюдайте инструкцию к воску по температуре ввода, перемешиванию и
          выдержке. Обе свечи перед оценкой должны провести в одинаковых
          условиях одинаковое время.
        </li>
        <li>
          Проверьте незажжённые свечи, затем проведите отдельные тесты горения в
          одном помещении. Между тестами проветрите комнату. Сравнивайте аромат
          с одного места через равные промежутки времени.
        </li>
      </ol>
      <p>
        Не оставляйте свечу без присмотра. Поставьте её на негорючую устойчивую
        поверхность вдали от сквозняка и горючих предметов. Если пламя стало
        слишком высоким, появилась устойчивая копоть или перегревается ёмкость,
        погасите свечу. В методике CandleScience один цикл длится до четырёх
        часов. Соблюдайте более короткий предел, если он предусмотрен для вашей
        свечи.
      </p>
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
          Как принять решение
        </h3>
        <p>
          Допустим, у А хорошо заметна слива, но в комнате остаётся в основном
          ваниль. У Б корица различима даже из коридора. Для задачи «фрукт без
          пряностей» выбирайте А и отдельно проверяйте сладость. Для следующей
          пробы к А можно подобрать более сухую сливовую композицию.
        </p>
      </div>
      <h2>Если результат разочаровал</h2>
      <Questions
        items={[
          [
            "Почему свеча пахнет в банке, а при горении почти нет?",
            [
              "Холодная и горячая ароматоотдача могут различаться. Запишите время выдержки, проверьте фитиль и образование расплава. Если горение нестабильно, сначала разберитесь с ним. В следующей пробе меняйте только одну переменную.",
            ],
          ],
          [
            "Можно ли оставить один фитиль для всех ароматов?",
            [
              "Для первой пары это полезное условие сравнения. Для выпуска каждой формулы проведите полный тест от первого до последнего цикла. Смена отдушки может потребовать другого фитиля даже при том же стакане.",
            ],
          ],
          [
            "Нужна ли сразу большая фасовка?",
            [
              "Посчитайте расход на несколько проб. При 6 г на одну свечу двух одинаковых заливок из 10 г не получится. Если сравниваете два разных аромата по одной свече, для этого примера достаточно по 10 г каждого.",
            ],
          ],
        ]}
      />

      <Link prefetch={false} className="cta" href="/candlescience">
        Выбрать отдушку CandleScience →
      </Link>
    </Reading>
  );
}
