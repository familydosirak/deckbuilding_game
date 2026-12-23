namespace Rift {
  export const spriteCache = new Map<string, HTMLCanvasElement>();
  const actorIcons = new Set(['core', 'player', ...Object.keys(enemies)]);
  const themes: Record<string, string[]> = {
    copper: ['#542a23', '#854731', '#b46845', '#dc9365', '#f9c29a'],
    gold: ['#663126', '#b36729', '#e7a439', '#ffcf57', '#fff1ad'],
    violet: ['#352052', '#693985', '#a366c8', '#d28ef6', '#fde5ff'],
    blue: ['#1d335c', '#36538f', '#5f91ca', '#8acafa', '#def7ff'],
    aqua: ['#183c53', '#24657d', '#409fa7', '#6fe0d2', '#dcfff0'],
    green: ['#273b2e', '#497550', '#74ad6e', '#abe48c', '#e2ffbd'],
    red: ['#522e45', '#91515c', '#d67a72', '#ffa387', '#ffe7b4'],
    silver: ['#30314f', '#5b6282', '#8995b0', '#c5d2e3', '#f6fffd'],
  };
  export function palette(id: string) {
    const c = cards[id];
    if (!c) return 'violet';
    if (c.icon === 'copper') return 'copper';
    if (c.icon === 'coins' || c.icon === 'chest') return 'gold';
    if (c.icon === 'silver' || c.icon === 'sword' || c.icon === 'tools' || c.icon === 'saw') return 'silver';
    if (c.icon === 'flame' || c.icon === 'heart' || c.icon === 'blast') return 'red';
    if (c.icon === 'potion' || c.icon === 'leaf' || c.icon === 'arrows' || c.icon === 'vortex')
      return 'green';
    if (c.icon === 'book' || c.icon === 'ice' || c.icon === 'scope') return 'blue';
    if (c.category === '능력 강화' || c.icon === 'bolt' || c.icon === 'wing' || c.icon === 'multi')
      return 'aqua';
    return 'violet';
  }
  const textureNames = [
    'copper',
    'coins',
    'silver',
    'crystal',
    'book',
    'vortex',
    'sword',
    'ring',
    'bolt',
    'shield',
    'lens',
    'eye',
    'clock',
    'chest',
    'potion',
    'flame',
    'ice',
    'laser',
    'saw',
    'multi',
    'wing',
    'heart',
    'tools',
    'arrows',
    'blast',
  ];
  const aliases: Record<string, string> = {
    shard: 'crystal',
    orb: 'crystal',
    leaf: 'wing',
    spark: 'blast',
    spear: 'multi',
  };
  const imageCache = new Map<string, HTMLImageElement>(),
    artUrls = new Map<string, string>();
  function itemPath(icon: string) {
    if (actorIcons.has(icon)) return './assets/actors/' + icon + '.png';
    const key = aliases[icon] || icon;
    return textureNames.includes(key) ? './assets/items/' + key + '.png' : '';
  }
  function pixelSprite(icon: string, theme: string) {
    const key = icon + '-' + theme,
      existing = spriteCache.get(key);
    if (existing) return existing;
    const c = document.createElement('canvas');
    c.width = c.height = 32;
    const ctx = c.getContext('2d')!,
      p = themes[theme] || themes.violet;
    ctx.strokeStyle = p[2];
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(16, 16, 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = p[4];
    for (const [x, y, w, h] of [
      [15, 2, 2, 9],
      [15, 22, 2, 9],
      [2, 15, 9, 2],
      [22, 15, 9, 2],
      [14, 14, 4, 4],
    ])
      ctx.fillRect(x, y, w, h);
    spriteCache.set(key, c);
    return c;
  }
  export function art(icon: string, theme = 'violet') {
    const url = itemPath(icon);
    if (url) return url;
    const k = icon + theme;
    if (!artUrls.has(k)) artUrls.set(k, pixelSprite(icon, theme).toDataURL());
    return artUrls.get(k)!;
  }
  export function sprite(icon: string, theme = 'violet'): HTMLCanvasElement | HTMLImageElement {
    const url = itemPath(icon);
    if (url) {
      let img = imageCache.get(url);
      if (!img) {
        img = new Image();
        img.src = url;
        imageCache.set(url, img);
      }
      if (img.complete && img.naturalWidth) return img;
    }
    return pixelSprite(icon, theme);
  }
}
