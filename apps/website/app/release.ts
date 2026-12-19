export const repo = "https://github.com/Arhaan-Siddiquee/VOID";
type Asset = {
  name: string;
  browser_download_url: string;
  size: number;
  state: string;
  digest?: string;
};
type Release = {
  tag_name: string;
  published_at: string;
  assets: Asset[];
  body: string;
  draft: boolean;
  prerelease: boolean;
};
export function stable(r: Release) {
  if (
    !r ||
    r.draft ||
    r.prerelease ||
    !/^v\d+\.\d+\.\d+$/.test(r.tag_name) ||
    !Number.isFinite(Date.parse(r.published_at))
  )
    return null;
  const name = "VOID_" + r.tag_name.slice(1) + "_x64-setup.exe";
  const asset = r.assets?.find(
    (a) =>
      a.name === name &&
      a.state === "uploaded" &&
      a.size > 0 &&
      a.browser_download_url ===
        repo + "/releases/download/" + r.tag_name + "/" + name,
  );
  return asset
    ? { asset, tag: r.tag_name, date: r.published_at, notes: r.body }
    : null;
}
export async function latest() {
  try {
    const response = await fetch(
      "https://api.github.com/repos/Arhaan-Siddiquee/VOID/releases/latest",
      { next: { revalidate: 600 }, signal: AbortSignal.timeout(4500) },
    );
    return response.ok ? stable(await response.json()) : null;
  } catch {
    return null;
  }
}
