import { PublicStore } from "@/components/PublicStore";
import Cabinet, { type Query } from "./Cabinet";
export const metadata = {
  title: "Личный кабинет · SCENTORY",
  robots: { index: false, follow: false },
};
export default function Page({ searchParams }: { searchParams: Query }) {
  return (
    <PublicStore privatePage>
      <Cabinet params={searchParams} />
    </PublicStore>
  );
}
