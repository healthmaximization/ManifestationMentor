export function safeAuthPath(value: string | null | undefined, fallback = "/studio") {
  if (!value?.startsWith("/") || value.startsWith("//") || /[\\\u0000-\u0020]/.test(value)) return fallback;
  return value;
}
