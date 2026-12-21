"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { owner } from "@/app/access";
import { db } from "@/lib/orders";
import { packLabel } from "@/components/packLabel";
import { credentials, issue } from "./bank.mjs";

export async function createPayment(form: FormData) {
  if (!(await owner())) redirect("/admin");
  const input = z
    .object({
      id: z.uuid(),
      version: z.coerce.number().int().nonnegative(),
      delivery: z.string().regex(/^\d{1,7}([.,]\d{1,2})?$/),
    })
    .safeParse(Object.fromEntries(form));
  if (!input.success || form.has("paid"))
    redirect("/admin/orders?error=fields");
  const { id, version, delivery } = input.data;
  const amount = Math.round(Number(delivery.replace(",", ".")) * 100);
  let error;
  try {
    const config = await credentials();
    error = await issue(db(), config, id, version, amount, packLabel);
  } catch {
    error = "review";
  }
  redirect(
    "/admin/orders?id=" + id + (error ? "&error=" + error : "&payment=1"),
  );
}
