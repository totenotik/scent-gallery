import Link from "next/link";
import { catalog } from "@/app/storefrontCatalog";
import { pathOf } from "@/lib/catalog";

const ids = {
  MMB: "75b62c5f-7d21-5ab2-a0e0-bac0dded8331",
  DPM: "0186ecd9-ace4-5c98-bb88-fc4ea76097d4",
  DPG: "aecf5a6d-3c6f-5cbc-b634-c86ebcbdc468",
};
export function Material({
  id,
  children,
}: {
  id: keyof typeof ids;
  children: string;
}) {
  const p = catalog().products.find(
    (x) => x.visible && x.product_id === ids[id],
  );
  return p ? (
    <Link prefetch={false} href={pathOf(p)}>
      {children}
    </Link>
  ) : (
    children
  );
}
