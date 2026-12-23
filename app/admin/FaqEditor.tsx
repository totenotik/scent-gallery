import { type Product, type Faq, pathOf } from "@/lib/catalog";

export function FaqEditor({
  value,
  products,
  change,
}: {
  value?: Faq;
  products: Product[];
  change: (value: Faq) => void;
}) {
  const block = value ?? { title: "Вопросы и ответы", items: [] };
  const items = block.items;
  const update = (index: number, patch: Partial<Faq["items"][number]>) =>
    change({
      ...block,
      items: items.map((row, i) => (i === index ? { ...row, ...patch } : row)),
    });
  function move(index: number, offset: number) {
    const next = [...items];
    next.splice(index + offset, 0, ...next.splice(index, 1));
    change({ ...block, items: next });
  }
  return (
    <div className="faqEditor">
      <label>
        Заголовок FAQ
        <input
          maxLength={250}
          value={block.title}
          onChange={(e) => change({ ...block, title: e.target.value })}
        />
      </label>
      <p>
        Выделите слова в ответе и выберите страницу для ссылки. Скрытые вопросы
        видны только в кабинете.
      </p>
      {items.map((row, i) => (
        <fieldset key={i}>
          <legend>
            Вопрос {i + 1}
            {!row.visible && " · скрыт"}
          </legend>
          <label>
            Вопрос
            <input
              maxLength={250}
              value={row.question}
              onChange={(e) => update(i, { question: e.target.value })}
            />
          </label>
          <label>
            Ответ
            <textarea
              rows={5}
              maxLength={5000}
              value={row.answer}
              onChange={(e) => update(i, { answer: e.target.value })}
            />
          </label>
          <select
            aria-label="Добавить ссылку"
            value=""
            onChange={(e) => {
              const field = e.target
                .closest("fieldset")!
                .querySelector("textarea")!;
              const { selectionStart: start, selectionEnd: end } = field;
              const label =
                row.answer.slice(start, end) ||
                e.target.selectedOptions[0].text;
              const link = "[" + label + "](" + e.target.value + ")";
              update(i, {
                answer:
                  row.answer.slice(0, start) + link + row.answer.slice(end),
              });
            }}
          >
            <option value="" disabled>
              Добавить ссылку…
            </option>
            <option value="/">Главная</option>
            <option value="/candlescience">CandleScience</option>
            <option value="/guide">Гид по отдушкам</option>
            <option value="/bases">Основы и добавки</option>
            {products
              .filter((p) => p.visible)
              .map((p) => (
                <option key={p.product_id} value={pathOf(p)}>
                  {p.name}
                </option>
              ))}
          </select>
          <div>
            <button
              type="button"
              className="bordered"
              disabled={!i}
              onClick={() => move(i, -1)}
            >
              ↑ Вверх
            </button>
            <button
              type="button"
              className="bordered"
              disabled={i === items.length - 1}
              onClick={() => move(i, 1)}
            >
              ↓ Вниз
            </button>
            <button
              type="button"
              className="bordered"
              onClick={() => update(i, { visible: !row.visible })}
            >
              {row.visible ? "Скрыть" : "Показать"}
            </button>
            <button
              type="button"
              className="bordered"
              onClick={() => {
                if (confirm("Удалить вопрос?"))
                  change({ ...block, items: items.filter((_, j) => j !== i) });
              }}
            >
              Удалить
            </button>
          </div>
        </fieldset>
      ))}
      <button
        type="button"
        className="bordered"
        disabled={items.length >= 50}
        onClick={() =>
          change({
            ...block,
            items: [...items, { question: "", answer: "", visible: false }],
          })
        }
      >
        + Добавить вопрос
      </button>
    </div>
  );
}
