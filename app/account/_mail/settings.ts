"use server";
import { randomBytes } from "node:crypto";
import { customer, db, digest } from "@/lib/orders";

export async function settings() {
  const user=await customer();
  const [s]=await db()`select
    coalesce((select email_enabled from shop.channels where customer=${user?.id??null}),true) as mail,
    (select enabled from shop.max_links where customer=${user?.id??null}) as max,
    exists(select from shop.channels where customer=${user?.id??null} and dismissed) as hidden,
    exists(select from shop.mail_health where seen>now()-interval '3 minutes') as online`;
  return {member:!!user,mail:!!s.mail,max:s.max as boolean|null,hidden:!!s.hidden,online:!!s.online};
}

export async function preference(channel:"email"|"max",on:boolean) {
  const user=await customer();
  if(!user || typeof on!=="boolean") return false;
  const sql=db();
  if(channel==="email"){
    await sql`insert into shop.channels(customer,email_enabled) values(${user.id},${on})
      on conflict(customer) do update set email_enabled=excluded.email_enabled`;
    return true;
  }
  if(channel!=="max") return false;
  const [row]=await sql`select shop.max_setting(${user.id},${on?"resume":"pause"},'') as result`;
  return ["enabled","paused"].includes(row.result);
}

export async function startMax(){
  const user=await customer();
  if(!user)return null;
  const key="sc_"+randomBytes(24).toString("hex");
  const [row]=await db()`select shop.max_setting(${user.id},'begin',${digest(key)}) as result,
    (select username from shop.max_bot) as username`;
  return row.result==="started" && /^[a-zA-Z0-9_]{2,100}$/.test(row.username)
    ? "https://max.ru/"+row.username+"?start="+key : null;
}
