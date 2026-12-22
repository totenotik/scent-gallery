"use client";
import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet.markercluster";
import "leaflet/dist/leaflet.css";
import "leaflet.markercluster/dist/MarkerCluster.css";
import "./leaflet-pickup.css";
import type { Point } from "./DeliveryFields";

type Props = {points: Point[]; selected?: Point; select: (p:Point)=>void};
const pin = (active:boolean) => L.divIcon({
  className: active ? "scPin scChosen" : "scPin",
  html: '<span aria-hidden="true"></span>', iconSize:[36,40], iconAnchor:[18,36]
});

export default function LeafletPickup({points, selected, select}:Props) {
  const host=useRef<HTMLDivElement>(null);
  const onPick=useRef(select);
  const focus=useRef<(p?:Point)=>void>(undefined);
  const [unavailable,fail]=useState(false);
  const [attempt,retry]=useState(0);
  useEffect(()=>{onPick.current=select},[select]);
  useEffect(()=>{
    const root=host.current;
    if(!root) return;
    const valid=points.filter(p=>p.lat && p.lon && Math.abs(p.lat)<=85.0511 && Math.abs(p.lon)<=180);
    if(!valid.length) return;
    const map=L.map(root,{scrollWheelZoom:false,maxZoom:19,minZoom:2,zoomAnimation:false,fadeAnimation:false});
    map.attributionControl.setPrefix(false);
    const tiles=L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{
      maxZoom:19, attribution:'&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>',
    });
    let timer:number;
    let loaded=false;
    const stop=()=>window.clearTimeout(timer);
    tiles.on("loading",()=>{
      stop();
      loaded=false;
      timer=window.setTimeout(()=>{if(!loaded) fail(true)},8000);
    }).on("tileload",()=>{loaded=true;stop();fail(false)})
      .on("load",()=>{stop();fail(!loaded)}).addTo(map);
    const group=L.markerClusterGroup({
      maxClusterRadius:42,showCoverageOnHover:false,animate:false,
      iconCreateFunction:c=>L.divIcon({className:"scGroup",iconSize:[40,40],html:String(c.getChildCount())})
    });
    const byCode=new Map<string,L.Marker>();
    const markers=valid.map(p=>{
      const m=L.marker([p.lat,p.lon],{icon:pin(false),title:p.code+" · "+p.address})
        .on("click",()=>onPick.current(p));
      byCode.set(p.code,m);
      return m;
    });
    group.addLayers(markers);
    map.addLayer(group);
    let highlighted:L.Marker|undefined;
    focus.current=(p)=>{
      highlighted?.setIcon(pin(false)).setZIndexOffset(0);
      highlighted=p?byCode.get(p.code):undefined;
      if(highlighted){
        const marker=highlighted;
        marker.setIcon(pin(true)).setZIndexOffset(1000);
        map.setView(marker.getLatLng(),16,{animate:false});
        if(!map.hasLayer(marker)) group.zoomToShowLayer(marker,()=>{});
      }else{
        map.fitBounds(group.getBounds(),{padding:[40,44],maxZoom:15,animate:false});
      }
    };
    const observer=new ResizeObserver(()=>map.invalidateSize({pan:false}));
    observer.observe(root);
    return ()=>{
      focus.current=undefined;
      observer.disconnect();
      tiles.off("loading").off("load").off("tileload");
      stop();
      map.remove();
    };
  },[points,attempt]);
  useEffect(()=>{focus.current?.(selected)},[points,selected,attempt]);
  return <div className="pickupMap scMap">
    <div ref={host} className="scCanvas" role="region" aria-label="Пункты выдачи СДЭК" />
    {unavailable && <div className="scOffline" role="status">Карта не загрузилась. Выберите пункт из списка выше.
      <button type="button" onClick={()=>{fail(false);retry(n=>n+1)}}>Повторить</button>
    </div>}
  </div>;
}
