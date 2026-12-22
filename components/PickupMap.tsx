"use client";
import { useEffect, useRef, useState } from "react";
import type { Point } from "./DeliveryFields";

type Coordinates = [number, number];
type Manager = {
  objects: {
    options: { set(options: object): void };
    events: { add(name: "click", cb: (event: { get(key:string): unknown }) => void): void };
  };
  add(collection: object): void;
};
type MapView = {
  destroy(): void;
  behaviors: { disable(name: string): void };
  geoObjects: { add(group: Manager): void; removeAll(): void };
  setCenter(coords: Coordinates, zoom: number): void;
  setBounds(bounds: Coordinates[], options: object): void;
};
type SDK = {
  ready(done: () => void): void;
  Map: new (host: HTMLElement, state: object, options?: object) => MapView;
  ObjectManager: new (options: object) => Manager;
};
declare global {
  interface Window {
    ymaps?: SDK;
  }
}
// A client-side route change retains the original document's CSP.
// Admin documents allow the isolated widget only, never the third-party SDK.
function widgetOnly() {
  const navigation = performance.getEntriesByType("navigation")[0];
  return /^\/admin(?:\/|$)/.test(new URL(navigation?.name || location.href).pathname);
}
let request: Promise<SDK> | undefined;
let retryAfter = 0;
function load(key: string) {
  if (request) return request;
  if (Date.now() < retryAfter && !window.ymaps?.ready) {
    return Promise.reject(new Error("Map unavailable"));
  }
  request = new Promise<SDK>((resolve, reject) => {
    const base = "https://api-maps.yandex.ru/2.1/";
    const existing = document.querySelector<HTMLScriptElement>(`script[src^="${base}"]`);
    const script = existing ?? document.createElement("script");
    let done = false;
    const timer = setTimeout(failed, 12000);
    function stop() {
      done = true;
      clearTimeout(timer);
      script.removeEventListener("load", ready);
      script.removeEventListener("error", failed);
    }
    function failed() {
      if (done) return;
      stop();
      if (!existing && !window.ymaps?.ready) script.remove();
      reject(new Error("Map unavailable"));
    }
    function ready() {
      const api = window.ymaps;
      if (!api?.ready) return failed();
      try {
        api.ready(() => {
          if (done) return;
          stop();
          resolve(api);
        });
      } catch { failed(); }
    }
    if (window.ymaps?.ready) return ready();
    script.addEventListener("load", ready, { once: true });
    script.addEventListener("error", failed, { once: true });
    if (!existing) {
      script.src = base + "?lang=ru_RU&csp=true&apikey=" + encodeURIComponent(key);
      script.async = true;
      document.head.appendChild(script);
    }
  });
  void request.catch(() => {
    request = undefined;
    retryAfter = Date.now() + 15000;
  });
  return request;
}
export function warmPickupMap(key: string) {
  if (widgetOnly()) return;
  void load(key).catch(() => { /* The mounted map can retry or use the iframe. */ });
}
const coords = (p: Point): Coordinates => [p.lat, p.lon];
export default function PickupMap({
  points,
  selected,
  apiKey: browserKey,
  allowRetry,
  select,
}: {
  points: Point[];
  selected?: Point;
  apiKey: string;
  allowRetry: boolean;
  select: (p: Point) => void;
}) {
  const apiKey = widgetOnly() ? "" : browserKey;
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
    if (!root || !apiKey || failed) return;
    let disposed = false,
      map: MapView | undefined;
    // Bound the visible wait without cancelling the shared background download.
    const fallback = window.setTimeout(() => {
      disposed = true;
      setFailed(true);
    }, 2500);
    load(apiKey)
      .then((y) => {
        if (disposed) return;
        window.clearTimeout(fallback);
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
      window.clearTimeout(fallback);
      map?.destroy();
    };
  }, [apiKey, attempt, failed]);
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
    let disposed = false;
    const frame = requestAnimationFrame(() => {
      try {
        const manager = new y.ObjectManager({
          clusterize: true, gridSize: 64, clusterPreset: "islands#blueClusterIcons",
        });
        manager.objects.options.set({
          preset: "islands#blueCircleDotIcon", openBalloonOnClick: false,
        });
        manager.objects.events.add("click", event => {
          const point = valid[Number(event.get("objectId")) - 1];
          if (!disposed && point) onPick.current(point);
        });
        const lo = coords(valid[0]), hi = coords(valid[0]);
        manager.add({
          type: "FeatureCollection",
          features: valid.map((point, index) => {
            const xy = coords(point);
            for (let j = 0; j < 2; j++) {
              lo[j] = Math.min(lo[j], xy[j]);
              hi[j] = Math.max(hi[j], xy[j]);
            }
            return {
              type: "Feature", id: index + 1,
              geometry: { type: "Point", coordinates: xy },
              properties: { hintContent: point.code.replace(/[^a-z0-9-]/gi, "") },
            };
          }),
        });
        map.geoObjects.add(manager);
        focus.current = (p) => {
          if (p?.lat && p.lon) map.setCenter(coords(p), 16);
          else if (lo[0] === hi[0] && lo[1] === hi[1]) map.setCenter(coords(valid[0]), 14);
          else map.setBounds([lo, hi], {
              checkZoomRange: false,
              zoomMargin: 32,
            });
        };
        focus.current(choice.current);
      } catch {
        setFailed(true);
      }
    });
    return () => { disposed = true; cancelAnimationFrame(frame); };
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
              retryAfter = 0;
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
