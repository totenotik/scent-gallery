import { db, digest } from "@/lib/orders";

export async function POST(request:Request) {
  const secret=request.headers.get("x-max-bot-api-secret") || "";
  if(!/^[a-f0-9]{64}$/.test(secret)) return new Response(null,{status:403});
  if(Number(request.headers.get("content-length"))>131072) return new Response(null,{status:413});
  try {
    const data=await request.json();
    const start=data?.update_type==="bot_started" && (data.chat_type??"dialog")==="dialog";
    const m=data?.message;
    const user=start?data.user:m?.sender;
    const stop=data?.update_type==="message_created" && m?.recipient?.chat_type==="dialog" && !m.link &&
      ["стоп","/stop"].includes(String(m.body?.text).trim().toLowerCase());
    const uid=user?.user_id;
    const action=start && typeof data.payload==="string" && /^sc_[a-f0-9]{48}$/.test(data.payload) ? "start":stop?"stop":"ignore";
    const valid=Number.isSafeInteger(uid)&&uid>0&&user?.is_bot===false;
    const hash=action==="start"?digest(data.payload):"";
    const stamp=digest([uid,action,hash,data?.timestamp,m?.body?.mid].join("|"));
    const [row]=await db()`select shop.max_receive(${digest(secret)},${stamp},${valid?uid:0},${action},${hash}) as result`;
    return new Response(null,{status:row.result==="denied"?403:200,headers:{"X-Scentory-Max":"ok"}});
  } catch {
    return new Response(null,{status:503});
  }
}
