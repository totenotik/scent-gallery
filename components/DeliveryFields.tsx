"use client";
import { useState, useRef, useEffect, useMemo } from "react";
type City = { city: string; code: number; region: string };
import dynamic from "next/dynamic";
import { preconnect } from "react-dom";
import { Search, X } from "lucide-react";

const LeafletPickup = dynamic(() => import("./LeafletPickup"), {
  ssr: false,
  loading: () => <div className="pickupMap" role="status">Загружаем карту ПВЗ…</div>,
});
const PickupMap = dynamic(() => import("./PickupMap"), {
  ssr: false,
  loading: () => <div className="pickupMap" role="status">Загружаем карту ПВЗ…</div>,
});
export type Point = {
  code: string;
  address: string;
  lat: number;
  lon: number;
  hours: string;
  directions: string;
  phones: string[];
};
import { searchForms } from "./layoutSearch";
type Saved = { city: string; address: string };
function warmPickupMap(key: string) {

  void import("./PickupMap").then(module => {
    if (key) module.warmPickupMap(key);
  }).catch(() => { /* The list remains usable without the map. */ });
}
export function DeliveryFields({
  mapKey = "",
  opened = true,
  profile = false,
  saved,
  disabled = false,
  clearError,
}: {
  mapKey?: string;
  opened?: boolean;
  profile?: boolean;
  saved?: Saved;
  disabled?: boolean;
  clearError?: () => void;
}) {
  const [leaflet, setLeaflet] = useState(true);
  const prefix = profile ? "profile-" : "";
  const [city, setCity] = useState(saved?.city || "");
  const [cities, setCities] = useState<City[]>([]);
  const [cityCode, setCityCode] = useState(0);
  const [region, setRegion] = useState("");
  const [key, setKey] = useState(mapKey);
  const [open, expand] = useState<"city" | "point" | null>(null);
  const [active, highlight] = useState(-1);
  const [manual, setManual] = useState(!!saved?.address);
  const cityInput = useRef<HTMLInputElement>(null);
  const pointInput = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const edited = useRef(false);
  const [address, setAddress] = useState(saved?.address || "");
  const [point, pick] = useState<Point>();
  const [points, list] = useState<Point[]>([]);
  const [query, filter] = useState("");

  const [searching, setSearching] = useState(false);
  const [status, message] = useState("");
  if (opened && !disabled && !leaflet) {
    preconnect("https://api-maps.yandex.ru");
    preconnect("https://yandex.ru");
  }
  useEffect(() => {
    if (!opened || disabled) return;
    // Only the chosen provider may load. Street tiles wait for the city selection.
    if (leaflet) void import("./LeafletPickup").catch(() => {});
    else warmPickupMap(key);
  }, [opened, disabled, leaflet, key]);
  useEffect(() => {
    if (!opened || disabled) return;
    const controller = new AbortController();
    fetch("/api/pickup?cities=ru", { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((v) => {
        if (v?.cities && !controller.signal.aborted) {
          setCities(v.cities);
          setKey(v.mapKey || "");
        }
      })
      .catch(() => {});
    return () => controller.abort();
  }, [opened, disabled, mapKey]);
  const pending = useRef<AbortController | null>(null);
  useEffect(
    () => () => {
      clearTimeout(timer.current);
      pending.current?.abort();
    },
    [],
  );

  useEffect(() => {
    if (!opened || !saved?.city || edited.current) return;
    const ctrl = new AbortController();
    const restore = async () => {
      if (ctrl.signal.aborted || edited.current || !saved) return;
      pick(undefined);
      list(old => old.length ? [] : old);
      setCity(saved.city);
      const coded = !disabled && /^[A-Z]{2,}[A-Z0-9-]*\d[A-Z0-9-]*, /i.test(saved.address);
      setAddress(coded ? "" : saved.address);
      setManual(!!saved.address && !coded);
      setCityCode(0);
      setRegion("");
      if (disabled || (saved.address && !saved.address.includes(", "))) return;
      try {
        const r = await fetch(
          "/api/pickup?city=" + encodeURIComponent(saved.city),
          { signal: ctrl.signal },
        );
        if (!r.ok) throw Error();
        const data = await r.json();
        const current = data.points?.find(
          (p: Point) => p.code + ", " + p.address === saved.address,
        );
        if (ctrl.signal.aborted || edited.current) return;
        if (!current && saved.address) {
          if (!coded) return;
          setAddress("");
          message("Сохранённый ПВЗ не найден по прежнему адресу. Выберите пункт заново.");
        }
        if (data.mapKey) setKey(data.mapKey);
        list(data.points);
        if (current) setAddress(saved.address);
        pick(current);
        setCityCode(data.cityCode || 0);
        setRegion(data.region || "");
        setManual(!data.points.length);
      } catch {
        if (!ctrl.signal.aborted && !edited.current) {
          setManual(true);
          if (coded) message("Не удалось проверить сохранённый ПВЗ. Выберите его заново или укажите адрес вручную.");
        }
        /* Keep saved manual address when offline. */
      }
    };
    void Promise.resolve().then(restore);
    return () => ctrl.abort();
  }, [saved, opened, disabled]);
  function cancel() {
    clearTimeout(timer.current);
    pending.current?.abort();
    expand(null);
    setSearching(false);
    message("");
  }
  const indexed = useMemo(
    () =>
      cities.map((c) => ({
        ...c,
        normalized: c.city.toLowerCase().replaceAll("ё", "е"),
      })),
    [cities],
  );
  const matches = useMemo(() => {
    const forms = searchForms(city);
    const value = forms[0];
    return value
      ? indexed
          .filter((c) => forms.some((f) => c.normalized.startsWith(f)))
          .sort(
            (a, b) =>
              a.city.length - b.city.length ||
              a.city.localeCompare(b.city, "ru"),
          )
      : [];
  }, [indexed, city]);
  function edit(value: string) {
    edited.current = true;
    cancel();
    setCity(value);
    setCityCode(0);
    setRegion("");
    setManual(false);
    list((old) => (old.length ? [] : old));
    pick(undefined);
    filter("");
    setAddress("");
    highlight(-1);
    expand("city");
    const forms = searchForms(value);
    const q = forms[0];
    const exact = indexed.filter((c) => forms.includes(c.normalized));
    if (q.length >= 2 && (exact.length === 1 || !cities.length))
      timer.current = setTimeout(
        () => void search(exact[0]?.city || value.trim(), exact[0]?.code || 0),
        450,
      );
  }
  function keyboard(
    e: React.KeyboardEvent<HTMLInputElement>,
    kind: "city" | "point",
    count: number,
    choose: (index: number) => void,
  ) {
    if (e.key === "Escape" && open) {
      e.preventDefault();
      e.stopPropagation();
      expand(null);
      clearTimeout(timer.current);
      return;
    }
    if (e.key === "Enter") {
      e.preventDefault();
      if (open === kind && count) choose(active < 0 ? 0 : active);
      else if (kind === "city" && city.trim().length > 1) void search();
      return;
    }
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    clearTimeout(timer.current);
    expand(kind);
    if (!count) return;
    const i =
      (active + (e.key === "ArrowDown" ? 1 : active < 0 ? 0 : -1) + count) %
      count;
    highlight(i);
    requestAnimationFrame(() =>
      document
        .getElementById(prefix + kind + "-option-" + i)
        ?.scrollIntoView({ block: "nearest" }),
    );
  }
  async function search(value = city.trim(), code = cityCode) {
    clearTimeout(timer.current);
    expand(null);
    highlight(-1);
    setManual(false);
    setCity(value);
    setCityCode(code);
    edited.current = true;
    pending.current?.abort();
    const controller = new AbortController();
    pending.current = controller;
    setSearching(true);
    if (!profile) filter("");

    setAddress("");
    list((old) => (old.length ? [] : old));
    pick(undefined);
    message("Ищем пункты выдачи…");
    try {
      const response = await fetch(
        "/api/pickup?city=" +
          encodeURIComponent(value) +
          (code ? "&code=" + code : ""),
        { signal: controller.signal },
      );
      if (!response.ok) throw Error();
      const result = await response.json();
      if (controller.signal.aborted) return;

      if (result.cityCode) {
        setCityCode(result.cityCode);
        setCity(result.city);
      }
      setRegion(result.region || "");
      if (result.mapKey) setKey(result.mapKey);
      list(result.points);
      if (!result.points.length && !result.cities?.length) setManual(true);
      if (result.cities?.length) {
        if (!cities.length) setCities(result.cities);
        expand("city");
        message("Выберите город и регион из списка.");
        return;
      }
      message(
        result.points.length
          ? ""
          : "Город или пункт не найден. Укажите адрес вручную.",
      );
    } catch {
      if (!controller.signal.aborted) {
        setManual(true);
        message(
          "Список ПВЗ недоступен. Укажите адрес вручную для проверки менеджером.",
        );
      }
    } finally {
      if (!controller.signal.aborted) setSearching(false);
    }
  }
  function select(p: Point) {
    expand(null);
    highlight(-1);
    filter("");
    edited.current = true;
    pick(p);
    setAddress(p.code + ", " + p.address);
    clearError?.();
  }
  const normalize = (v: string) =>
    v
      .toLowerCase()
      .replaceAll("ё", "е")
      .replace(/[^а-яa-z0-9]+/g, " ");
  const options = useMemo(() => {
    if (!query.trim()) return points;
    const tokens = query
      .trim()
      .split(/\s+/)
      .map((t) =>
        searchForms(t)
          .map((f) => normalize(f).trim())
          .filter(Boolean),
      );
    return points.filter((p) => {
      const value = normalize(p.code + " " + p.address);
      return tokens.every((forms) => forms.some((t) => value.includes(t)));
    });
  }, [points, query]);
  const showMap = opened && !disabled && !manual && points.some(p => p.lat && p.lon && Math.abs(p.lat)<=90 && Math.abs(p.lon)<=180);
  return (
    <fieldset>
      <input type="hidden" name="cityCode" value={cityCode} />
      <input type="hidden" name="pointCode" value={point?.code || ""} />
      <legend>Доставка СДЭК</legend>
      {!profile && (
        <p>Стоимость доставки менеджер уточнит после оформления заказа.</p>
      )}
      <div
        className="pickupField"
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) expand(null);
        }}
      >
        <label htmlFor={prefix + "delivery-city"}>Город доставки</label>
        <input
          ref={cityInput}
          id={prefix + "delivery-city"}
          className="ym-disable-keys"
          name="city"
          autoComplete="off"
          required
          pattern={String.raw`(?=.*\p{L})\s*\S.*\S\s*`}
          title="Укажите город доставки"
          minLength={2}
          maxLength={80}
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={open === "city" && !!matches.length}
          aria-controls={prefix + "delivery-cities"}
          aria-activedescendant={
            open === "city" && active >= 0
              ? prefix + "city-option-" + active
              : undefined
          }
          placeholder="Начните вводить город"
          value={city}
          onFocus={() => {
            expand("city");
            highlight(-1);
          }}
          onClick={() => expand("city")}
          onKeyDown={(e) =>
            keyboard(
              e,
              "city",
              matches.length,
              (i) => void search(matches[i].city, matches[i].code),
            )
          }
          onChange={(e) => edit(e.target.value)}
        />
        {city ? (
          <button
            type="button"
            className="pickupClear"
            title="Очистить город"
            aria-label="Очистить город"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              edit("");
              cityInput.current?.focus();
            }}
          >
            <X size={18} />
          </button>
        ) : (
          <Search size={18} />
        )}
        {open === "city" && !!matches.length && (
          <div
            id={prefix + "delivery-cities"}
            role="listbox"
            className="pvzResults"
            aria-label="Города СДЭК"
            key={city}
          >
            {matches.map((c, i) => (
              <button
                type="button"
                tabIndex={-1}
                role="option"
                aria-selected={active === i}
                id={prefix + "city-option-" + i}
                key={c.code}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => void search(c.city, c.code)}
              >
                <b>{c.city}</b>
                <small>{[c.region, "Россия"].filter(Boolean).join(", ")}</small>
              </button>
            ))}
          </div>
        )}
      </div>
      {!!cityCode && !!points.length && (
        <p>
          {["Россия", region !== city && region, city]
            .filter(Boolean)
            .join(", ")}
        </p>
      )}
      {open === "city" &&
        !!cities.length &&
        city.trim().length > 1 &&
        !matches.length && (
          <p>Город не найден. Проверьте название или укажите ПВЗ вручную.</p>
        )}
      <p role="status">{status}</p>
      {!profile && <strong className="deliveryMethod">СДЭК · пункт выдачи</strong>}
      {!manual && (
        <div
          className="pickupField"
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget)) expand(null);
          }}
        >
          <label htmlFor={prefix + "delivery-point"}>Пункт выдачи СДЭК</label>
          <input
            id={prefix + "delivery-point"}
            ref={pointInput}
            className="ym-disable-keys"
            type="search"
            autoComplete="off"
            name={profile && !point ? "address" : undefined}
            required={!point}
            disabled={!points.length && !profile}
            placeholder="Выберите пункт получения"
            role="combobox"
            aria-autocomplete="list"
            aria-controls={prefix + "delivery-points"}
            aria-expanded={open === "point"}
            aria-activedescendant={
              open === "point" && active >= 0
                ? prefix + "point-option-" + active
                : undefined
            }
            value={
              point ? point.code + ", " + city + ", " + point.address : query
            }
            onFocus={(e) => {
              highlight(-1);
              expand("point");
              if (point) e.currentTarget.select();
            }}
            onClick={() => expand("point")}
            onChange={(e) => {
              pick(undefined);
              setAddress("");
              edited.current = true;
              filter(e.target.value);
              highlight(-1);
              expand("point");
            }}
            onKeyDown={(e) =>
              keyboard(e, "point", options.length, (i) => select(options[i]))
            }
          />
          {point || query ? (
            <button type="button" className="pickupClear" aria-label="Очистить пункт выдачи" title="Очистить пункт выдачи"
              onMouseDown={e => e.preventDefault()}
              onClick={() => {
                edited.current = true;
                pick(undefined);
                setAddress("");
                filter("");
                highlight(-1);
                expand("point");
                pointInput.current?.focus();
              }}><X size={18}/></button>
          ) : <Search size={18} />}
          {open === "point" && (
            <div
              id={prefix + "delivery-points"}
              className="pvzResults"
              role="listbox"
              aria-label="Пункты выдачи"
              key={query}
            >
              {!options.length && (
                <p>Проверьте улицу, номер дома или код ПВЗ.</p>
              )}
              {options.map((p, i) => (
                <button
                  type="button"
                  role="option"
                  tabIndex={-1}
                  id={prefix + "point-option-" + i}
                  aria-selected={active === i}
                  key={p.code}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => select(p)}
                >
                  <b>
                    {p.code}, {city}
                  </b>
                  <small>{p.address}</small>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
      {profile && query && !point && !manual && (
        <small>
          Выберите ПВЗ из списка. Если сохранить адрес вручную, его проверит
          менеджер.
        </small>
      )}
      {point && <input type="hidden" name="address" value={address} />}
      {manual && (
        <label>
          {profile ? "Пункт выдачи или адрес" : "Пункт выдачи СДЭК вручную"}
          <input
            className="ym-disable-keys"
            required
            name="address"
            minLength={3}
            pattern={String.raw`(?=.*[\p{L}\d])\s*\S.+\S\s*`}
            title="Укажите код ПВЗ или адрес с улицей и домом"
            value={address}
            maxLength={250}
            placeholder="Код ПВЗ или улица и дом"
            onChange={(e) => {
              cancel();
              edited.current = true;
              setAddress(e.target.value);
            }}
          />
          <small>Адрес проверит менеджер.</small>
        </label>
      )}
      {showMap && leaflet && <LeafletPickup points={points} selected={point} select={select} />}
      {showMap && !leaflet && (
        <PickupMap
          key={key}
          apiKey={key}
          allowRetry={profile}
          points={points}
          selected={point}
          select={select}
        />
      )}
      {point && (
        <div className="pickupInfo">
          <strong>
            {point.code} · {city}, {point.address}
          </strong>
          {point.directions && <p>{point.directions}</p>}
          {point.hours && <p>Время работы — {point.hours}</p>}
          {!!point.phones.length && <p>Телефоны — {point.phones.join(", ")}</p>}
        </div>
      )}
      <div className="pickupLinks">
        {point && (
          <button
            type="button"
            onClick={() => {
              pick(undefined);
              edited.current = true;
              pointInput.current?.focus();
              expand("point");
              setAddress("");
              clearError?.();
            }}
          >
            Изменить
          </button>
        )}
        {showMap && (
          <button type="button" onClick={() => setLeaflet(v => !v)}>
            {leaflet ? "Яндекс Карты" : "OpenStreetMap"}
          </button>
        )}
        {!point && (
          <button
            type="button"
            disabled={searching}
            onClick={() => {
              if (manual) {
                if (city.trim().length >= 2) void search();
                else setManual(false);
              } else {
                cancel();
                setManual(true);
                edited.current = true;
                list((old) => (old.length ? [] : old));
                setAddress("");
              }
            }}
          >
            {manual ? "Найти ПВЗ" : "Ввести адрес вручную"}
          </button>
        )}
        {!leaflet && !showMap && <a
          href={
            point && point.lat && point.lon
              ? "https://yandex.ru/maps/?z=17&pt=" + point.lon + "," + point.lat
              : "https://yandex.ru/maps/?text=" +
                encodeURIComponent("СДЭК пункт выдачи " + city.trim())
          }
          rel="noreferrer"
          target="_blank"
        >
          Открыть Яндекс Карты
        </a>}
      </div>
    </fieldset>
  );
}
