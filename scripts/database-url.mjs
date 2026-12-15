// Compose loads this module before the standalone Next.js server.
function encoded(name) {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is required`);
  return encodeURIComponent(value);
}

process.env.DATABASE_URL =
  `postgresql://${encoded("DB_USER")}:${encoded("DB_PASSWORD")}@db:5432/${encoded("DB_NAME")}`;
