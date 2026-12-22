"use client";
import {useEffect,useState} from "react";
import {Mail,MessageCircle} from "lucide-react";
import {settings,preference,startMax} from "@/app/account/_mail/settings";
import "./Channels.css";

type State=Awaited<ReturnType<typeof settings>>;
export default function Channels({mode,initial,open=true,children}:{children?:React.ReactNode;mode:"cart"|"receipt"|"offer"|"profile";initial?:State;open?:boolean}) {
  const [s,set]=useState(initial);
  const [busy,lock]=useState(false);
  const [pending,wait]=useState(false);
  const [error,warn]=useState("");
  useEffect(()=>{
    if(!open)return;
    let active=true;
    async function refresh(){
      try {
        const value=await settings();
        if(active){set(old=>old&&!old.member&&!value.member?{...value,mail:old.mail}:value);if(value.max===true)wait(false)}
      }catch{if(active)warn("Обновите страницу для проверки уведомлений.")}
    }
    if(!initial||pending)void refresh();
    window.addEventListener("focus",refresh);
    const timer=pending?window.setInterval(refresh,5000):undefined;
    const end=pending?window.setTimeout(()=>wait(false),600000):undefined;
    return ()=>{active=false;window.removeEventListener("focus",refresh);clearInterval(timer);clearTimeout(end)};
  },[open,initial,pending]);
  if(!s)return error?<small>{error}</small>:null;
  const show=mode==="profile" || (s.max===null&&!s.hidden);
  if(!show&&mode!=="cart")return null;
  async function change(channel:"email"|"max",on:boolean){
    if(!s||busy)return;
    warn("");lock(true);
    let tab:Window|null=null;
    try{
      if(channel==="max"&&s.max===null){
        tab=window.open("about:blank","_blank");
        if(tab)tab.opener=null;
        const url=await startMax();
        if(!url)throw Error();
        if(tab)tab.location.replace(url);else window.location.assign(url);
        wait(true);
      }else{
        if(s.member&&!await preference(channel,on))throw Error();
        set({...s,[channel==="email"?"mail":"max"]:on});
      }
    }catch{tab?.close();warn("Не удалось изменить настройки. Повторите через несколько минут.")}
    finally{lock(false)}
  }
  return <section className="scentChannels" aria-label="Уведомления о заказах">
    {(mode==="cart"||mode==="profile")&&<>
      <label><Mail size={18}/><span>Уведомления на email</span>
        <input type="checkbox" role="switch" checked={s.mail} disabled={busy} onChange={()=>change("email",!s.mail)}/></label>
      {mode==="cart"&&!s.member&&<input type="hidden" name="guestMail" value={s.mail?"yes":"no"}/>}
      {!s.online&&s.mail&&<small>Отправка писем пока недоступна.</small>}
    </>}
    {show&&<>
      <label><MessageCircle size={18}/><span>Получайте уведомления в MAX</span>
        {s.member?<input type="checkbox" role="switch" checked={s.max===true} disabled={busy}
          onChange={()=>change("max",!s.max)}/>:<a href="/account?tab=profile#notifications" target="_blank" rel="noopener">Войти</a>}</label>
      <small>{pending?"Запустите бота в MAX. Уведомления включатся автоматически.":s.max?"Подключено":s.max===false?"На паузе":s.member?"Ссылка на оплату, трек СДЭК и готовность к выдаче.":mode==="receipt"?"Для следующих заказов подключите MAX в профиле.":"Войдите до заказа, чтобы получать сообщения в MAX."}</small>
    </>}
    {mode==="profile" && s.max===false && children}
    {error&&<small role="alert">{error}</small>}
  </section>;
}
