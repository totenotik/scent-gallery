"use client";
import {useState} from "react";
export default function Copy({value}:{value:string}){
 const [label,set]=useState("Скопировать");
 return <button type="button" onClick={async()=>{try{await navigator.clipboard.writeText(value);set("Скопировано")}catch{set("Скопируйте вручную")}}}>{label}</button>;
}
