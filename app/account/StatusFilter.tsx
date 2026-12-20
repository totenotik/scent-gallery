"use client";
export function StatusFilter({
  value,
  options,
}: {
  value: string;
  options: Record<string, string>;
}) {
  return (
    <select
      name="status"
      aria-label="Статус заказа"
      defaultValue={value}
      onChange={(event) => event.target.form?.requestSubmit()}
    >
      <option value="">Все статусы</option>
      {Object.entries(options).map(([k, v]) => (
        <option key={k} value={k}>
          {v}
        </option>
      ))}
    </select>
  );
}
