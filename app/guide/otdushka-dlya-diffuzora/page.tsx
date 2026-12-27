import Link from "next/link";
import Image from "next/image";
import { materials } from "../materials";
import { Cover } from "../_reading/Cover";
import { Reading, Questions, articleMetadata } from "../_reading/Reading";
import { Material } from "@/app/bases/Materials";
import { fragrances } from "./scents";
import { BlendCheck } from "./BlendCheck";
import "./diffuser.css";

const item = materials.diffuser;
export const metadata = articleMetadata(item);
export default function Article({
  searchParams,
}: PageProps<"/guide/otdushka-dlya-diffuzora">) {
  return (
    <Reading item={item} searchParams={searchParams}>
      <p>
        Сначала проверьте, одобрена ли отдушка для выбранной основы. Затем
        найдите в сертификате IFRA строку для диффузоров с палочками. Только
        после этого имеет смысл сравнивать запах и расход. Даже прозрачная смесь
        может не подходить для вашего изделия.
      </p>
      <div className="guideIntro">
        <Cover item={item} priority />
        <div>
          <h2>Какие данные понадобятся</h2>
          <p>
            Уточните марку основы, найдите предел IFRA 10A и проверьте, подходит
            ли отдушка для палочкового диффузора на этой основе.
          </p>
          <a href="#tool-4">Проверить отдушку ↓</a>
        </div>
      </div>
      <h2>Сколько отдушки можно добавить в свою базу</h2>
      <p>
        Предел IFRA 10A показывает максимальную долю отдушки в готовой смеси для
        диффузора с палочками. Он зависит от состава отдушки и типа изделия. Для
        одного и того же аромата при переходе с{" "}
        <Material id="MMB">MMB Kuraray</Material> на{" "}
        <Material id="DPM">DOWANOL DPM</Material> этот предел сохраняется.
      </p>
      <div className="frame use ownTable">
        <table>
          <thead>
            <tr>
              <th scope="col">Отдушка</th>
              <th scope="col">Предел IFRA 10A</th>
              <th scope="col">Своя база</th>
            </tr>
          </thead>
          <tbody>
            {fragrances.map(({ name, id, limit, warning }) => (
              <tr key={id}>
                <td>
                  <Link prefetch={false} href={"/oils/" + id}>
                    {name}
                  </Link>
                </td>
                <td>{limit.toLocaleString("ru-RU")}%</td>
                <td>
                  {warning
                    ? "Не одобрено для новых рецептур"
                    : "По результатам тестов"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        Сначала подтвердите у поставщика совместимость отдушки с конкретной
        основой. Затем сравните пробы в допустимом диапазоне. Если поставщик
        указывает более низкий предел, соблюдайте его.
      </p>
      <p className="caption">
        Пределы указаны по сертификатам IFRA 51. Перед работой сверьте документ
        для своей партии. Для «Рождественского Очага» CandleScience с 30 октября
        2025 года не одобряет новые рецептуры палочковых диффузоров.
      </p>
      <h2 id="tool-4">Проверьте долю отдушки в своей базе</h2>
      <BlendCheck />
      <div role="note" className="testNotes">
        <h3>Почему у одной отдушки предел ниже?</h3>
        <p>
          У разных ароматов разный состав. Даже один компонент с низким
          допустимым содержанием может ограничить долю всей композиции. Какое
          вещество определило предел 4,13% у «Рождественского Очага», по этой
          цифре установить нельзя.
        </p>
        <p>
          В карточках CandleScience отметка «до 25%» у «Голубой Ели» относится к
          фирменной базе. Для неё «Кашемировая Слива» и «Рождественский Очаг» не
          одобрены. Переносить эти результаты на MMB и DOWANOL DPM нельзя.
        </p>
      </div>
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
        Как проверить отдушку на малом объёме
      </h2>
      <p>
        Рассмотрим пример расчёта. Если документы на вашу отдушку и её
        одобренную основу допускают 15% от конечной массы, для пробы 20 г
        отвесьте 17 г основы и 3 г отдушки. В инструкции к конкретной базе
        проверьте порядок смешивания. Эта пропорция иллюстрирует расчёт и не
        определяет лучшую ароматоотдачу.
      </p>
      <ol>
        <li>
          Запишите на этикетке название аромата, марку базы, долю и дату.
          Работайте по паспорту безопасности, с подходящими средствами защиты и
          вентиляцией, вдали от огня.
        </li>
        <li>
          Проверьте смесь сразу и на следующий день. Посмотрите сквозь флакон на
          тёмную линию. Есть ли взвесь, осадок или граница двух слоёв? Сравните
          с исходной основой в таком же флаконе.
        </li>
        <li>
          Если смесь однородна и применение подтверждено, установите новые
          палочки. Запишите их материал, число и длину. Зафиксируйте начальную
          массу всей сборки.
        </li>
        <li>
          Через одинаковые промежутки времени повторите взвешивание. Для оценки
          запаха каждый раз подходите с одной стороны и останавливайтесь в одном
          месте.
        </li>
      </ol>
      <figure className="visual">
        <Image
          unoptimized
          src="/images/guide/detail-4.webp"
          width="568"
          height="440"
          alt="Две пробы основы для диффузора на фоне тёмной линии, прозрачная и мутная"
          loading="lazy"
        />
        <figcaption>
          Тёмная линия за стеклом помогает увидеть помутнение. Это иллюстрация
          способа проверки, а не результаты испытаний конкретных отдушек.
        </figcaption>
      </figure>
      <h2>Что делать, если запах слабый</h2>
      <div className="frame use">
        <table>
          <thead>
            <tr>
              <th scope="col">Наблюдение</th>
              <th scope="col">Что проверить следующим</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>
                <span className="sight">
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 40 40"
                    width="40"
                    height="40"
                    stroke="currentColor"
                    fill="none"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="1.7"
                  >
                    <path d="M12 5h16M15 5v8l-6 7v12q0 3 3 3h16q3 0 3-3V20l-6-7V5" />
                    <path
                      d="M9 22q6-3 11 0t11 0v9q0 4-4 4H13q-4 0-4-4Z"
                      fill="#e1d2eb"
                    />
                    <path strokeDasharray=".6 4" d="M13 26h15M16 30h10" />
                  </svg>
                  Смесь помутнела
                </span>
              </td>
              <td>
                Отложите пробу. Проверьте чистоту посуды, состав и совместимость
                у поставщика. Не вводите дополнительные растворители наугад.
              </td>
            </tr>
            <tr>
              <td>
                <span className="sight">
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 40 40"
                    width="40"
                    height="40"
                    stroke="currentColor"
                    fill="none"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="1.7"
                  >
                    <path d="M18 18 10 5m10 13V3m2 15 8-13M15 18h10v4l6 4v7q0 2-2 2H11q-2 0-2-2v-7l6-4Z" />
                    <path d="M10 30q5-2 10 0t10 0v4H10Z" fill="#e1d2eb" />
                    <path
                      d="m6 11-2-1m30 1 2-1m-28 5H5m27 0h3"
                      stroke="#b35132"
                    />
                  </svg>
                  Палочки остаются сухими
                </span>
              </td>
              <td>
                Поставьте контроль с новыми палочками другого типа при том же
                составе.
              </td>
            </tr>
            <tr>
              <td>
                <span className="sight">
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 40 40"
                    width="40"
                    height="40"
                    stroke="currentColor"
                    fill="none"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="1.7"
                  >
                    <path d="M14 6C11 12 5 17 5 23a10 10 0 0 0 18 6M14 6l5 8M9 22q0 5 4 6" />
                    <circle cx="27" cy="24" r="10" fill="#ede3f3" />
                    <path d="M27 18v6l4 2" stroke="#b35132" />
                  </svg>
                  Жидкость быстро уходит
                </span>
              </td>
              <td>
                Проверьте обдув, нагрев и площадь открытой части палочек.
                Измените один параметр.
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <p>
        Например, за три полных дня масса сборки уменьшилась со 128,4 до 125,7
        г. Вычитаем 125,7 из 128,4 и делим на три. Получаем средний расход всей
        смеси — 0,9 г в сутки. По нему нельзя определить, насколько ярко
        ощущается аромат. Для следующей пробы воспользуйтесь{" "}
        <Link prefetch={false} href="/bases#consumption">
          калькулятором расхода
        </Link>
        .
      </p>
      <h2>Вопросы о совместимости</h2>
      <Questions
        items={[
          [
            "Можно ли перенести дозировку из свечи?",
            [
              "Нет. Для свечей и диффузоров с палочками в рассмотренных документах разные категории, 12 и 10A. У воска и жидкой основы также разные требования к составу.",
            ],
          ],
          [
            "Что выбрать, если одна отдушка плохо работает с разными палочками?",
            [
              "Вернитесь к подтверждённой связке отдушки и базы. Если поставщик допускает несколько основ, проведите ",
              {
                href: "/guide/mmb-vs-dowanol-dpm",
                label: "сравнение ММБ и Дованола",
              },
              " с одним ароматом. Оставьте неизменными флакон и комплект палочек.",
            ],
          ],
          [
            "Можно ли эту смесь наливать в ультразвуковой прибор?",
            [
              "Приведённые данные относятся к диффузорам с палочками. Для электрического прибора используйте только жидкости, разрешённые его изготовителем.",
            ],
          ],
        ]}
      />

      <Link prefetch={false} className="cta" href="/bases">
        Сравнить основы для диффузоров →
      </Link>
    </Reading>
  );
}
