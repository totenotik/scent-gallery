import postgres from "postgres";
import { cookies } from "next/headers";
import { createHash } from "node:crypto";

let pool: ReturnType<typeof postgres> | undefined;
export function db() {
  if (!process.env.DATABASE_URL && !process.env.PGHOST)
    throw Error("Database unavailable");
  return (pool ??= postgres(process.env.DATABASE_URL || "", {
    max: 5,
    idle_timeout: 20,
    connect_timeout: 4,
  }));
}
export const stages = {
  new: "Новая заявка",
  confirmed: "Подтверждён",
  packing: "Собираем",
  shipped: "В пути",
  ready: "Готов к выдаче",
  done: "Завершён",
  cancelled: "Отменён",
};
export type Customer = {
  id: string;
  email: string;
  name: string;
  phone: string;
  city: string;
  address: string;
};
export type Line = {
  product_id: string;
  variant_id: string;
  name: string;
  sku: string;
  mg: number;
  ml?: number;
  price: number;
  qty: number;
  cover: string;
};
export type Order = Omit<Customer, "id"> & {
  id: string;
  number: string;
  customer: string | null;
  created: Date;
  items: Line[];
  subtotal: string;
  delivery: number | null;
  paid: boolean;
  pickup: { code: string; mode: string } | null;
  invoice?:boolean; im_number?:string|null; merchant_number?:string|null;
  shipment: string | null;
  tracking: string;
  version: number;
  status: keyof typeof stages;
};
export const digest = (token: string) =>
  createHash("sha256").update(token).digest("hex");
export async function customer() {
  const token = (await cookies()).get("sc_customer")?.value;
  if (!token) return;
  const [user] = await db()<
    Customer[]
  >`select c.id,email,name,phone,city,address from shop.customers c
    join shop.sessions s on c.id=s.customer where s.token=${digest(token)} and s.expires>now()`;
  return user;
}
