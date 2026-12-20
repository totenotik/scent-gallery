"use client";
import { useEffect, useRef, useState } from "react";
import type { Point } from "./Checkout";

type Coordinates = [number, number];
type Mark = { events: { add(event: string, handler: () => void): void } };
type Group = { add(marks: Mark[]): void; getBounds(): Coordinates[] | null };
type MapView = {
  destroy(): void;
  behaviors: { disable(name: string): void };
  geoObjects: { add(group: Group): void };
  setCenter(coords: Coordinates, zoom: number): void;
  setBounds(bounds: Coordinates[], options: object): void;
};
type SDK = {
  ready(done: () => void): void;
  Map: new (host: HTMLElement, state: object) => MapView;
  Clusterer: new (options: object) => Group;
  Placemark: new (coords: Coordinates, props: object, options: object) => Mark;
};
declare global {
  interface Window {
    ymaps?: SDK;
  }
}
let request: Promise<SDK> | undefined;
function load(key: string) {
  if (request) return request;
  request = new Promise<SDK>((resolve, reject) => {
    const script = document.createElement("script");
    const failed = () => {
      clearTimeout(timer);
      script.remove();
      request = undefined;
      reject(new Error("Map unavailable"));
    };
    const timer = setTimeout(failed, 12000);
    function ready() {
      const api = window.ymaps;
      if (!api) return failed();
      api.ready(() => {
        clearTimeout(timer);
        resolve(api);
      });
    }
    if (window.ymaps) return ready();
    script.src =
      "https://api-maps.yandex.ru/2.1/?lang=ru_RU&csp=true&apikey=" +
      encodeURIComponent(key);
    script.async = true;
    script.onerror = failed;
    script.onload = ready;
    document.head.appendChild(script);
  });
  return request;
}
const coords = (p: Point): Coordinates => [p.lat, p.lon];
export default function PickupMap({
  points,
  selected,
  apiKey,
  select,
}: {
  points: Point[];
  selected?: Point;
  apiKey: string;
  select: (p: Point) => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  const focus = useRef<((p?: Point) => void) | null>(null);
  const choice = useRef(selected);
  useEffect(() => {
    choice.current = selected;
    focus.current?.(selected);
  }, [selected]);
  const onPick = useRef(select);
  useEffect(() => {
    onPick.current = select;
  }, [select]);
  useEffect(() => {
    const root = host.current;
    if (!root || !apiKey) return;
    const valid = points.filter(
      (p) => p.lat && p.lon && Math.abs(p.lat) <= 90 && Math.abs(p.lon) <= 180,
    );
    let disposed = false,
      map: MapView | undefined;
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        io.disconnect();
        load(apiKey)
          .then((y) => {
            if (disposed) return;
            if (!valid.length) throw Error();
            map = new y.Map(root, {
              center: coords(valid[0]),
              zoom: 12,
              controls: ["zoomControl"],
            });
            map.behaviors.disable("scrollZoom");
            const group = new y.Clusterer({
              preset: "islands#blueClusterIcons",
              groupByCoordinates: false,
            });
            group.add(
              valid.map((p) => {
                const marker = new y.Placemark(
                  coords(p),
                  { hintContent: p.code.replace(/[^a-z0-9-]/gi, "") },
                  {
                    preset: "islands#blueCircleDotIcon",
                    openBalloonOnClick: false,
                  },
                );
                marker.events.add("click", () => onPick.current(p));
                return marker;
              }),
            );
            map.geoObjects.add(group);
            const bounds = group.getBounds();
            focus.current = (p) => {
              if (p?.lat && p.lon) map?.setCenter(coords(p), 16);
              else if (valid.length > 1 && bounds)
                map?.setBounds(bounds, {
                  checkZoomRange: true,
                  zoomMargin: 32,
                });
            };
            focus.current(choice.current);
          })
          .catch(() => {
            if (!disposed) setFailed(true);
          });
      },
      { rootMargin: "180px" },
    );
    io.observe(root);
    return () => {
      disposed = true;
      io.disconnect();
      focus.current = null;
      map?.destroy();
    };
  }, [points, apiKey]);
  if (!apiKey || failed)
    return <p>Карта недоступна. Выберите пункт из списка.</p>;
  return (
    <div
      ref={host}
      className="pickupMap"
      aria-label="Яндекс Карта пунктов выдачи СДЭК"
    />
  );
}
