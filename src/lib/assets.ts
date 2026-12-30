const RAW_BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? '';

export const BASE_PATH =
  RAW_BASE && RAW_BASE !== '/' ? RAW_BASE.replace(/\/+$/, '') : '';

export function assetUrl(relativePath: string): string {
  const clean = relativePath.replace(/^\/+/, '');
  return BASE_PATH ? `${BASE_PATH}/${clean}` : `/${clean}`;
}
