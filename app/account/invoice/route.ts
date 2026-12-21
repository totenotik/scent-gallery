import { owner } from "@/app/access";
import { customer,db } from "@/lib/orders";
import { z } from "zod";

export async function GET(req:Request){
  const id=z.uuid().safeParse(new URL(req.url).searchParams.get("id"));
  if(!id.success)return new Response(null,{status:404});
  const admin=await owner(),user=await customer();
  if(!admin&&!user)return new Response(null,{status:403});
  const [o]=await db()`select i.pdf,o.number from shop.orders o join shop.invoices i on i.purchase=o.id
    where o.id=${id.data} and (${admin} or (o.customer=${user?.id??null} and o.status!='cancelled'))`;
  if(!o)return new Response(null,{status:404});
  return new Response(new Uint8Array(o.pdf),{headers:{"Content-Type":"application/pdf","Content-Disposition":'attachment; filename="SCENTORY-'+o.number+'.pdf"',"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff","Content-Security-Policy":"sandbox"}});
}
