export function normalizeDisplayArtist(name?: string): string {
  if (!name || !name.trim()) return 'Unknown Artist';
  return name.trim().replace(/\s+/g, ' ');
}

export function normalizeDisplayAlbum(name?: string): string {
  if (!name || !name.trim()) return 'Unknown Album';
  return name.trim().replace(/\s+/g, ' ');
}

export function generateArtistKey(name?: string): string {
  return normalizeDisplayArtist(name).toLowerCase();
}

export function generateAlbumKey(albumArtist: string, album: string): string {
  return `${generateArtistKey(albumArtist)}::${normalizeDisplayAlbum(album).toLowerCase()}`;
}

// Simple base64 encoding to make safe deterministic IDs for URLs
export function encodeSafeId(key: string): string {
  // Using btoa might not be available directly in React Native without a polyfill,
  // but we can just use a simple hex or URL-safe replacement for keys since keys are already normalized.
  // We'll replace non-alphanumeric chars with their hex code to be absolutely safe for URL params.
  return key.split('').map(c => {
    if (/[a-zA-Z0-9]/.test(c)) return c;
    return '-' + c.charCodeAt(0).toString(16) + '-';
  }).join('');
}

// It's helpful to decode if needed, but we probably only use ID for routing and matching.
export function decodeSafeId(safeId: string): string {
  return safeId.replace(/-([0-9a-f]+)-/g, (match, hex) => {
    return String.fromCharCode(parseInt(hex, 16));
  });
}
