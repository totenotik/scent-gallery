"use client";
import { useEffect, useRef, useState } from "react";
import type { Point } from "./DeliveryFields";

type Coordinates = [number, number];
type Mark = { events: { add(event: string, handler: () => void): void } };
type Group = { add(marks: Mark[]): void; getBounds(): Coordinates[] | null };
type MapView = {
  destroy(): void;
  behaviors: { disable(name: string): void };
  geoObjects: { add(group: Group): void; removeAll(): void };
  setCenter(coords: Coordinates, zoom: number): void;
  setBounds(bounds: Coordinates[], options: object): void;
};
type SDK = {
  ready(done: () => void): void;
  Map: new (host: HTMLElement, state: object, options?: object) => MapView;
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
    const timer = setTimeout(failed, 9000);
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
export function prepareMap(key: string) {
  void load(key).catch(() => { /* The mounted map can retry or use the iframe. */ });
}
const coords = (p: Point): Coordinates => [p.lat, p.lon];
export default function PickupMap({
  points,
  selected,
  apiKey,
  allowRetry,
  select,
}: {
  points: Point[];
  selected?: Point;
  apiKey: string;
  allowRetry: boolean;
  select: (p: Point) => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const [attempt, retry] = useState(0);
  const [failed, setFailed] = useState(false);
  const [view, setView] = useState<{ map: MapView; y: SDK }>();
  const selectedAtMount = useRef(selected);
  const initial = useRef(selected || points.find(p => p.lat && p.lon));
  const onPick = useRef(select);
  useEffect(() => {
    onPick.current = select;
  }, [select]);
  useEffect(() => {
    const root = host.current;
    if (!root || !apiKey) return;
    let disposed = false,
      map: MapView | undefined;
    load(apiKey)
      .then((y) => {
        if (disposed) return;
        map = new y.Map(root, {
          center: initial.current ? coords(initial.current) : [59, 88],
          zoom: selectedAtMount.current ? 16 : 11,
          controls: ["zoomControl"],
        }, { yandexMapDisablePoiInteractivity: true, suppressMapOpenBlock: true });
        map.behaviors.disable("scrollZoom");
        setView({ map, y });
      })
      .catch(() => {
        if (!disposed) setFailed(true);
      });
    return () => {
      disposed = true;
      map?.destroy();
    };
  }, [apiKey, attempt]);
  const choice = useRef(selected);
  const focus = useRef<((p?: Point) => void) | null>(null);
  useEffect(() => {
    if (!view) return;
    const { map, y } = view;
    focus.current = null;
    map.geoObjects.removeAll();
    const valid = points.filter(
      (p) => p.lat && p.lon && Math.abs(p.lat) <= 90 && Math.abs(p.lon) <= 180,
    );
    if (!valid.length) return;
    const frame = requestAnimationFrame(() => {
      try {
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
          if (p?.lat && p.lon) map.setCenter(coords(p), 16);
          else if (valid.length === 1) map.setCenter(coords(valid[0]), 14);
          else if (bounds)
            map.setBounds(bounds, {
              checkZoomRange: false,
              zoomMargin: 32,
            });
        };
        focus.current(choice.current);
      } catch {
        setFailed(true);
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [view, points]);
  useEffect(() => {
    choice.current = selected;
    if (!focus.current) return;
    const frame = requestAnimationFrame(() => {
      try { focus.current?.(selected); } catch { setFailed(true); }
    });
    return () => cancelAnimationFrame(frame);
  }, [view, points, selected]);
  if (!apiKey || failed) {
    // The embedded widget does not expose marker clicks to the parent document.
    const valid = points.filter(
      (p) => p.lat && p.lon && Math.abs(p.lat) <= 90 && Math.abs(p.lon) <= 180,
    );
    if (!valid.length) return null;
    const pins =
      selected?.lat && selected.lon ? [selected] : valid.slice(0, 30);
    const params = new URLSearchParams({
      l: "map",
      pt: pins.map((p) => p.lon + "," + p.lat + ",pm2blm").join("~"),
      ...(pins.length === 1
        ? { ll: pins[0].lon + "," + pins[0].lat, z: "16" }
        : {}),
    });
    return (
      <>
        <iframe
          className="pickupMap"
          title="Пункты СДЭК на Яндекс Картах"
          referrerPolicy="origin"
          src={"https://yandex.ru/map-widget/v1/?" + params}
        />
        <p>
          Выберите ПВЗ в списке выше.{" "}
          {!selected &&
            valid.length > pins.length &&
            "На обзорной карте показаны первые 30 пунктов."}
        </p>
        {allowRetry && apiKey && (
          <button
            type="button"
            onClick={() => {
              setView(undefined);
              setFailed(false);
              retry((n) => n + 1);
            }}
          >
            Повторить загрузку карты с выбором ПВЗ
          </button>
        )}
      </>
    );
  }
  return (
    <>
    {!view && <small role="status">Загружаем карту ПВЗ… Можно выбрать пункт из списка.</small>}
    <div
      ref={host}
      className="pickupMap"
      aria-label="Яндекс Карта пунктов выдачи СДЭК"
    />
    </>
  );
}
