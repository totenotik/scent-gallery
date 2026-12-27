import { canonicalStorefront } from "@/app/storefront-host";
import { permanentRedirect } from "next/navigation";
import { bases } from "@/components/Bases";

export default async function BasesRedirect({ searchParams }: PageProps<"/bases-additives">) {
  await canonicalStorefront("/bases-additives", searchParams);
  permanentRedirect(bases.path);
}
