export type Country = { code: string; name: string };
export const COUNTRIES_URL =
  "https://restcountries.com/v3.1/all?fields=cca2,name";
const names = new Intl.DisplayNames(["zh-Hant"], { type: "region" });
export function countryOption(code: string): Country {
  return { code, name: names.of(code) ?? code };
}
export function parseCountries(data: unknown): Country[] {
  if (!Array.isArray(data)) throw new Error("國家清單格式錯誤");
  const codes = new Set<string>();
  for (const row of data) {
    if (
      row &&
      typeof row === "object" &&
      typeof row.cca2 === "string" &&
      /^[A-Z]{2}$/.test(row.cca2)
    )
      codes.add(row.cca2);
  }
  if (!codes.size) throw new Error("國家清單為空");
  return Array.from(codes, countryOption).sort((a, b) =>
    a.code === b.code
      ? 0
      : a.code === "TW"
        ? -1
        : b.code === "TW"
          ? 1
          : a.code.localeCompare(b.code),
  );
}
export async function fetchCountries(signal: AbortSignal): Promise<Country[]> {
  const response = await fetch(COUNTRIES_URL, {
    signal,
    credentials: "omit",
    referrerPolicy: "no-referrer",
  });
  if (!response.ok) throw new Error("無法取得國家清單");
  return parseCountries(await response.json());
}
