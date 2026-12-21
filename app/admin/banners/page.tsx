import { BrandBanner } from "@/components/BrandBanner";
import Image from "next/image";
import { redirect } from "next/navigation";
import { read } from "@/lib/store";
import { owner } from "@/app/access";
import { slots } from "@/lib/banners";
import { banner } from "../actions";
export const metadata = {
  title: "Баннеры · SCENTORY",
  robots: { index: false, follow: false },
};
export default async function Banners({
  searchParams,
}: PageProps<"/admin/banners">) {
  if (!(await owner())) redirect("/admin");
  const d = read(),
    q = await searchParams;
  const ids = { ...d.banners, hero: d.pages[0].cover, brand: d.pages[1].cover };
  return (
    <main className="mx-auto w-full max-w-3xl px-5 py-10 text-stone-900">
      <a href="/admin">← Страницы</a>
      <h1 className="my-5 text-3xl font-bold">Баннеры</h1>
      <p>
        JPG, PNG или WebP до 8 МБ. После сохранения изображение сразу видно на
        витрине. Для шапки выберите отдельный логотип SCENTORY.
      </p>
      {q.status && (
        <p role="status" className="my-5 bg-orange-50 p-4">
          {q.status === "ok"
            ? "Сохранено"
            : "Не удалось сохранить. Проверьте файл и повторите загрузку."}
        </p>
      )}
      <form action={banner} className="my-6 rounded-xl bg-orange-50 p-5">
        <input type="hidden" name="slot" value="bundle" />
        <input type="hidden" name="revision" value={d.revision} />
        <label className="block font-semibold">
          Весь комплект SCENTORY
          <input
            className="my-4 block w-full file:rounded-lg file:bg-white file:p-3 file:mr-3"
            name="image"
            type="file"
            multiple
            required
            accept="image/png,image/webp"
          />
        </label>
        <p>
          Выберите все семь файлов из распакованного архива с исходными именами.
          Обновятся три баннера, два логотипа и фото канистр. Полоса меню
          останется образцом.
        </p>
        <button className="mt-4 rounded-full bg-stone-900 px-6 py-3 text-white">
          Заменить комплект
        </button>
      </form>
      {Object.entries(slots).map(([key, label]) => {
        const id = ids[key as keyof typeof ids];
        return (
          <form
            key={key}
            action={banner}
            className="my-6 border-t border-stone-200 pt-5"
          >
            <input type="hidden" name="slot" value={key} />
            <input type="hidden" name="revision" value={d.revision} />
            <label className="block font-semibold">
              {key === "brand" ? "CandleScience · Главный баннер" : label}
              {key === "brand" ? <BrandBanner cover={id} /> : id && (
                <Image
                  width={720}
                  height={240}
                  className="mt-4 h-auto max-h-56 object-contain object-left"
                  unoptimized
                  src={"/media/" + id}
                  alt={label}
                />
              )}
              <input
                type="file"
                name="image"
                className="my-4 block w-full font-normal file:mr-3 file:rounded-lg file:bg-stone-100 file:p-3"
                accept="image/png,image/jpeg,image/webp"
                required
              />
            </label>
            <button className="rounded-full bg-stone-900 px-6 py-3 text-white">
              Сохранить
            </button>
            {id && (
              <button formNoValidate className="px-5" name="remove" value="yes">
                Снять с витрины
              </button>
            )}
          </form>
        );
      })}
    </main>
  );
}
