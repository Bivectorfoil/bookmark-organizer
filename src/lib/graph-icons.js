// Cytoscape draws the graph into a canvas, outside Svelte's SVG tree.
export function graphSymbols(color) {
  const paths = {
    folder: 'M2 18V6a2 2 0 0 1 2-2h5l3 3h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2zM2 10h20',
    topic: 'M3 4a1 1 0 0 1 1-1h8l9 9a1.5 1.5 0 0 1 0 2l-7 7a1.5 1.5 0 0 1-2 0l-9-9Z M8 6.75a1.25 1.25 0 1 0 0 2.5 1.25 1.25 0 0 0 0-2.5Z',
    domain: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M2 12h20 M12 2q-8 10 0 20 8-10 0-20Z',
    bookmark: 'M5 21V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16l-7-5z'
  };
  return Object.fromEntries(Object.entries(paths).map(([type, path]) => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="72" height="72" viewBox="0 0 24 24">
      <path d="${path}" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>`;
    return [type, 'data:image/svg+xml;base64,' + btoa(svg)];
  }));
}

async function readLocalIcon(pageUrl) {
  try {
    const source = new URL(chrome.runtime.getURL('/_favicon/'));
    source.searchParams.set('pageUrl', pageUrl);
    source.searchParams.set('size', '32');
    const image = new Image();
    await new Promise((resolve, reject) => {
      image.onload = resolve;
      image.onerror = reject;
      image.src = source.href;
    });

    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 32;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(image, 0, 0, 32, 32);
    const pixels = ctx.getImageData(0, 0, 32, 32).data;
    // A transparent monochrome mark can disappear on one of the two surfaces.
    let darkest = 255;
    let lightest = 0;
    for (let i = 0; i < pixels.length; i += 4) {
      if (pixels[i + 3] < 32) continue;
      const gray = (pixels[i] + pixels[i + 1] + pixels[i + 2]) / 3;
      darkest = Math.min(darkest, gray);
      lightest = Math.max(lightest, gray);
    }
    if (darkest > lightest) return null;
    if (lightest < 100 || darkest > 175) {
      ctx.globalCompositeOperation = 'destination-over';
      ctx.fillStyle = lightest < 100 ? '#F5F5F7' : '#1D1D1F';
      ctx.beginPath();
      ctx.roundRect(0, 0, 32, 32, 6);
      ctx.fill();
    }
    return canvas.toDataURL();
  } catch {
    return null;
  }
}

export function createFaviconLoader() {
  // Keep requests local to this graph. Chrome can return a generic globe on a cache miss.
  const cache = new Map();
  let placeholder;
  return async (page, preferSiteIcon = false) => {
    let url;
    try {
      url = new URL(page);
    } catch {
      return null;
    }
    if (!['https:', 'http:'].includes(url.protocol)) return null;
    url.username = url.password = url.hash = '';
    placeholder ??= readLocalIcon('https://favicon-miss.invalid/');
    const home = url.origin + '/';
    const candidates = preferSiteIcon ? [home, url.href] : [url.href, home];
    for (const key of new Set(candidates)) {
      if (!cache.has(key)) cache.set(key, readLocalIcon(key));
      const icon = await cache.get(key);
      if (icon && icon !== await placeholder) return icon;
    }
    return null;
  };
}
