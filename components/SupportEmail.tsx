const email = "totenot@yandex.ru";

export function SupportEmail({ subject }: { subject?: string }) {
  const query = subject ? "?subject=" + encodeURIComponent(subject) : "";
  return <a href={"mailto:" + email + query}>{email}</a>;
}
