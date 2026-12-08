export type DialogLinkValues = Record<string, string | undefined>;

// The query string of a link that opens a page's dialog by its flag, with the values the dialog starts with; `extra`
// keeps the page's own params, such as the tab its list sits on
export function dialogLink(flag: string, values: DialogLinkValues = {}, extra: Record<string, string> = {}): string {
  const params = new URLSearchParams({ ...extra, [flag]: '1' });
  for (const [key, value] of Object.entries(values)) {
    if (value) params.set(key, value);
  }
  return `?${params.toString()}`;
}

// Takes a dialog link out of a URL's params: the values of the given keys it carries, and the params left without the
// flag and those keys; undefined when the URL holds no link for the flag
export function takeDialogLink<K extends string>(
  params: URLSearchParams,
  flag: string,
  keys: readonly K[],
): { values: Partial<Record<K, string>>; rest: URLSearchParams } | undefined {
  if (!params.has(flag)) return undefined;
  const values: Partial<Record<K, string>> = {};
  const rest = new URLSearchParams(params);
  rest.delete(flag);
  for (const key of keys) {
    const value = params.get(key);
    if (value) values[key] = value;
    rest.delete(key);
  }
  return { values, rest };
}
