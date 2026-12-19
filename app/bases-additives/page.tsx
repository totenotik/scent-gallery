import { permanentRedirect } from "next/navigation";
import { bases } from "@/components/Bases";

export default function BasesRedirect() {
  permanentRedirect(bases.path);
}
