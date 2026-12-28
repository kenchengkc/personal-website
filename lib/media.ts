// next.config.mjs hashes the public files and only caches this revision immutably.
export function mediaUrl(path: string) {
  return `${path}?v=${process.env.NEXT_PUBLIC_MEDIA_VERSION}`;
}
