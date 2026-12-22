import { notFound } from "next/navigation";
import { owner } from "@/app/access";
import Analyst from "./Analyst";
import "./seo.css";
export const metadata = {
  title: "SEO · AI-аналитик",
  robots: { index: false, follow: false },
};
export default async function Page() {
  if (!(await owner())) notFound();
  return <Analyst />;
}
