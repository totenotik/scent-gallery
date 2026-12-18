"use client";
import React, { useEffect, useRef, useState } from "react";
let task;
function sdk(key) {
  if (window.ymaps)
    return new Promise((resolve) =>
      window.ymaps.ready(() => resolve(window.ymaps)),
    );
  if (!task)
    task = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      const timer = setTimeout(() => reject(Error("Карта недоступна")), 12000);
      script.src =
        "https://api-maps.yandex.ru/2.1/?lang=ru_RU&apikey=" +
        encodeURIComponent(key);
      script.async = true;
      script.onload = () =>
        window.ymaps?.ready(() => {
          clearTimeout(timer);
          resolve(window.ymaps);
        });
      script.onerror = () => {
        clearTimeout(timer);
        reject(Error("Карта недоступна"));
      };
      document.head.append(script);
    }).catch((e) => {
      task = null;
      throw e;
    });
  return task;
}
export function PickupMap({ points, select, mapKey }) {
  const host = useRef(),
    click = useRef(select);
  useEffect(() => {
    click.current = select;
  }, [select]);
  const [error, setError] = useState(false);
  const key = mapKey;
  useEffect(() => {
    if (!points.length || !key) return;
    let dead = false,
      map,
      timer,
      observer;
    const root = host.current;
    const mount = async () => {
      observer?.disconnect();
      try {
        const y = await sdk(key);
        if (dead) return;
        const draw = () => {
          if (dead) return;
          map = new y.Map(root, {
            center: [points[0].lat, points[0].lon],
            zoom: 12,
            controls: ["zoomControl"],
          });
          map.behaviors.disable("scrollZoom");
          const cluster = new y.Clusterer();
          cluster.add(
            points.map((p) => {
              const mark = new y.Placemark(
                [p.lat, p.lon],
                {},
                { openBalloonOnClick: false },
              );
              mark.events.add("click", () => click.current(p));
              return mark;
            }),
          );
          map.geoObjects.add(cluster);
          if (points.length > 1 && cluster.getBounds())
            map.setBounds(cluster.getBounds(), {
              checkZoomRange: true,
              zoomMargin: 35,
            });
        };
        const quiet = () => {
          clearTimeout(timer);
          timer = setTimeout(() => {
            document.removeEventListener("scroll", quiet, true);
            try {
              draw();
            } catch {
              setError(true);
            }
          }, 120);
        };
        document.addEventListener("scroll", quiet, true);
        cleanup = () => document.removeEventListener("scroll", quiet, true);
        quiet();
      } catch {
        if (!dead) setError(true);
      }
    };
    let cleanup = () => {};
    if ("IntersectionObserver" in window) {
      observer = new IntersectionObserver(
        (x) => {
          if (x.some((v) => v.isIntersecting)) mount();
        },
        { rootMargin: "220px" },
      );
      observer.observe(root);
    } else mount();
    return () => {
      dead = true;
      clearTimeout(timer);
      cleanup();
      observer?.disconnect();
      map?.destroy();
    };
  }, [points, key]);
  if (!points.length) return null;
  if (!key) return <p>Выберите ПВЗ из списка</p>;
  return (
    <>
      {error && <p>Карта недоступна. Выберите ПВЗ из списка.</p>}
      <div
        aria-label="Карта ПВЗ"
        ref={host}
        style={{ height: error ? 0 : 310 }}
      />
    </>
  );
}
