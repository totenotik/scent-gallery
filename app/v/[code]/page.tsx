import { canonicalStorefront } from "@/app/storefront-host";
import { notFound, redirect } from "next/navigation";
import { listing } from "@/components/Listing";
import { pathOf } from "@/lib/catalog";

export default async function VariantLink({ params, searchParams }: PageProps<"/v/[code]">) {
  const { code } = await params;
  if (!/^[\w-]{22}$/.test(code)) notFound();
  await canonicalStorefront(`/v/${code}`, searchParams);
  const bytes = Buffer.from(code, "base64url");
  if (bytes.toString("base64url") !== code) notFound();
  const hex = bytes.toString("hex");
  const product = (await listing(0)).products.find((p) =>
    p.variants.some((v) => v.variant_id.replaceAll("-", "").toLowerCase() === hex),
  );
  if (!product) notFound();
  const variant = product.variants.find((v) => v.variant_id.replaceAll("-", "").toLowerCase() === hex)!;
  redirect(pathOf(product) + "?variant=" + variant.variant_id);
}
