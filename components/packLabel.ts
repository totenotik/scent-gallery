type PackSize = { mg: number; ml?: number };

export function packLabel(v: PackSize) {
  if (v.ml) return (v.ml / 1000).toLocaleString("ru-RU") + " л";
  if (v.mg >= 1_000_000) return (v.mg / 1_000_000).toLocaleString("ru-RU", {maximumFractionDigits: 6}) + " кг";
  return v.mg ? (v.mg / 1000).toLocaleString("ru-RU") + " г" : "Фасовка не задана";
}

export function unitPrice(v: PackSize & { price: number }) {
  const size = (v.ml || v.mg) / 1000;
  if (!size || !v.price) return "";
  return (Math.round(v.price / size) / 100).toLocaleString("ru-RU") + (v.ml ? " ₽ / л" : " ₽ / г");
}
