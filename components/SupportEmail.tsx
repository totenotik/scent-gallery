const email = "totenot@yandex.ru";

export function SupportEmail({ subject, icon }: { subject?: string; icon?: React.ReactNode }) {
  const query = subject ? "?subject=" + encodeURIComponent(subject) : "";
  return <a href={"mailto:" + email + query}>{icon}{email}</a>;
}
