export type Drive = {
  root: string;
  label: string;
  total: number;
  free: number;
  kind: string;
  fs: string;
  removable: boolean;
};
export const bytes = (n: number) => {
  const k = Math.min(5, Math.floor(Math.log(Math.max(1, n)) / Math.log(1024)));
  return (
    (n / 1024 ** k).toLocaleString("en", { maximumFractionDigits: 1 }) +
    " " +
    ["B", "KiB", "MiB", "GiB", "TiB", "PiB"][k]
  );
};
