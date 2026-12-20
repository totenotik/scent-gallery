import Cabinet, { type Query } from "../../account/Cabinet";
export const metadata = {
  title: "Заявки и заказы · SCENTORY",
  robots: { index: false, follow: false },
};
export default function Page({ searchParams }: { searchParams: Query }) {
  return <Cabinet params={searchParams} admin />;
}
