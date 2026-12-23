import Link from "next/link";
import { articlePath } from "../guide/article";
import { Consumption, Scales } from "./Measurements";
import { Material } from "./Materials";
import { properties } from "./properties";
import "./comparison.css";
export function Comparison() {
  return (
    <section id="compare" className="homeGuide baseCompare">
      <h2>Чем отличаются MMB, DOWANOL DPM и DPG?</h2>
      <p>
        При 20 °C MMB летучее DPM, а DPM менее вязкий. DPG гуще обоих
        растворителей. Чтобы оценить расход готовой смеси, взвесьте диффузор до
        и после теста.
      </p>
      <div className="basePair">
        <Scales />
        <div className="basePanel">
          <h3>Сравнение свойств при 20 °C</h3>
          <table aria-label="Свойства растворителей при 20 °C">
            <thead>
              <tr>
                {["Показатель", "MMB", "DPM", "DPG"].map((x) => (
                  <th key={x} scope="col">
                    {x}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {properties.map(({ name, unit, values }, i) => (
                <tr key={name}>
                  <th scope="row">
                    {i === 1 ? "Динамическая вязкость" : name}, {unit}
                  </th>
                  {values.map((v, j) => (
                    <td key={j}>
                      {!i && j < 2 ? "≈" : ""}
                      {v.toLocaleString("ru-RU")}
                      {i === 1 && j === 1 ? "*" : ""}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <small>
            * Вязкость DPM при 20 °C указана для Solvenon DPM (BASF, CAS
            34590-94-8). Для DOWANOL DPM производитель указывает 3,7 мПа·с при
            25 °C.
          </small>
        </div>
      </div>
      <div className="basePanel">
        <h3>Какую основу попробовать первой?</h3>
        <p>
          Сравните <Material id="MMB">MMB Kuraray</Material> и{" "}
          <Material id="DPM">DOWANOL DPM</Material> в отдельных флаконах с одной
          совместимой отдушкой. У MMB выше летучесть. У DPM ниже вязкость, что
          при одинаковом смачивании и поверхностном натяжении облегчает движение
          жидкости по палочкам.
        </p>
        <p>
          <Material id="DPG">Дипропиленгликоль (DPG)</Material> пригодится для
          разведения душистых веществ. Если DPG входит в рецепт диффузора,
          проверьте, доходит ли смесь до верхних концов палочек.
        </p>
        <p>
          <strong>Как быстро испаряется основа?</strong> Если принять скорость
          испарения н-бутилацетата за 100, у MMB индекс 7, у DPM — 3,5. Для DPG
          сопоставимого значения в техлистах нет. Эти индексы не показывают
          расход в граммах за день.
        </p>
      </div>
      <div className="basePanel" id="consumption">
        <h3>Измерьте расход своего диффузора</h3>
        <p>
          Взвесьте флакон вместе с жидкостью и палочками. Повторите взвешивание
          через неделю. Интенсивность аромата оцените отдельно.
        </p>
        <Consumption />
        <small>
          Средний расход = разница масс / число суток. Пример в полях условный.
        </small>
        <p>
          Сравнивайте пробы с одинаковой начальной массой смеси, одной отдушкой
          в одинаковой допустимой доле, одинаковыми флаконами, материалом и
          числом палочек. Сохраните температуру, обдув и период. Не доливайте
          смесь и не меняйте палочки.
        </p>
      </div>
      <Link href={`${articlePath}#test`}>Как провести сравнительный тест →</Link>
    </section>
  );
}
