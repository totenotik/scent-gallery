import { StaffHeader } from "../../account/StaffHeader";
import Cabinet, { type Query } from "../../account/Cabinet";
export const metadata = {
  title: "Заявки и заказы · SCENTORY",
  robots: { index: false, follow: false },
};
export default function Page({ searchParams }: { searchParams: Query }) {
  return <><StaffHeader /><Cabinet params={searchParams} admin /></>;
}
