import { withSeasons, winterId } from "@/components/ScentSeasons";
import { notFound } from "next/navigation";
import { read } from "@/lib/store";
import { owner } from "@/app/access";
import { OilCard } from "@/components/OilCard";
export const metadata = { robots: { index: false, follow: false } };
export default async function Preview({
  params,
}: PageProps<"/admin/preview/[id]">) {
  if (!(await owner())) notFound();
  const { id } = await params;
  const db = read();
  const p = db.products.find((x) => x.product_id === id);
  if (!p) notFound();
  return <OilCard p={withSeasons(p, winterId(db.sections))} preview />;
}
