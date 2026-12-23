// Shared character selection from world map
// Games read this to auto-select the character and skip their select screen

export function getWorldMapCharIndex(): number {
  if (typeof window === 'undefined') return -1;
  const saved = localStorage.getItem('worldMapChar');
  if (saved === null) return -1;
  const idx = parseInt(saved);
  return isNaN(idx) || idx < 0 || idx > 6 ? -1 : idx;
}
