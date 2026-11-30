// Resilient client-side download helper for ZIHNORA-Offline-App.html.
// Solves "File wasn't available on site" on Netlify Drop, static hosts, and single-file deployments.

function triggerHtmlBlobDownload(htmlContent: string, filename = 'ZIHNORA-Offline-App.html'): void {
  const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
  const blobUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = blobUrl;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  window.setTimeout(() => {
    document.body.removeChild(link);
    URL.revokeObjectURL(blobUrl);
  }, 1500);
}

function isValidStandaloneBundle(html: string): boolean {
  if (!html || html.length < 150_000) return false;
  if (html.includes('/src/main.tsx') || html.includes('/src/standalone-entry.tsx')) return false;
  if (!html.includes('<div id="root">')) return false;
  return true;
}

function buildStandaloneFromCurrentDom(): string | null {
  try {
    const clone = document.documentElement.cloneNode(true) as HTMLElement;
    const rootEl = clone.querySelector('#root');
    if (rootEl) {
      rootEl.innerHTML = '';
    }
    // Remove dynamically injected elements/cursors or SW scripts that shouldn't freeze in saved snapshot
    clone.querySelectorAll('script[src*="vite"], script[src*="registerSW"]').forEach((el) => el.remove());

    const inlineScripts = Array.from(clone.querySelectorAll('script:not([src])'));
    const hasBundledJs = inlineScripts.some((s) => (s.textContent?.length ?? 0) > 100_000);
    if (!hasBundledJs) return null;

    return `<!doctype html>\n${clone.outerHTML}`;
  } catch {
    return null;
  }
}

async function buildSelfContainedFromLiveAssets(): Promise<string | null> {
  try {
    const res = await fetch('/index.html', { cache: 'no-store' });
    if (!res.ok) return null;
    const indexHtml = await res.text();
    const doc = new DOMParser().parseFromString(indexHtml, 'text/html');

    // Collect and inline external stylesheets
    const cssLinks = Array.from(doc.querySelectorAll('link[rel="stylesheet"][href]'));
    for (const link of cssLinks) {
      const href = link.getAttribute('href');
      if (!href || href.startsWith('http')) continue;
      const cssRes = await fetch(href);
      if (cssRes.ok) {
        const cssText = await cssRes.text();
        const styleEl = doc.createElement('style');
        styleEl.textContent = cssText;
        link.replaceWith(styleEl);
      }
    }

    // Collect and inline same-origin bundled scripts
    const scriptTags = Array.from(doc.querySelectorAll('script[src]'));
    let totalJsBytes = 0;
    for (const script of scriptTags) {
      const src = script.getAttribute('src');
      if (!src || src.startsWith('http') || src.includes('registerSW')) {
        if (src?.includes('registerSW')) script.remove();
        continue;
      }
      if (src.includes('/src/')) {
        // Dev mode (Vite unbundled source) cannot be naively inlined
        return null;
      }
      const jsRes = await fetch(src);
      if (!jsRes.ok) return null;
      const jsText = await jsRes.text();
      totalJsBytes += jsText.length;
      const inlineScript = doc.createElement('script');
      inlineScript.setAttribute('type', 'module');
      inlineScript.textContent = jsText.replace(/<\/script/gi, '<\\/script');
      script.replaceWith(inlineScript);
    }

    if (totalJsBytes < 50_000) return null;
    const rootEl = doc.querySelector('#root');
    if (rootEl) rootEl.innerHTML = '';

    return `<!doctype html>\n${doc.documentElement.outerHTML}`;
  } catch {
    return null;
  }
}

export async function downloadZihnoraOfflineHtml(): Promise<{ ok: boolean; error?: string }> {
  try {
    // 1. Try pre-built static offline bundle with cache-busting
    if (typeof window !== 'undefined' && window.location.protocol !== 'file:') {
      try {
        const res = await fetch(`/zihnora-offline.html?t=${Date.now()}`, { cache: 'no-store' });
        if (res.ok) {
          const text = await res.text();
          if (isValidStandaloneBundle(text)) {
            triggerHtmlBlobDownload(text);
            return { ok: true };
          }
        }
      } catch {
        // Continue to resilient fallbacks
      }
    }

    // 2. If user is already running inside the standalone single-file build (local file:// or Netlify single-file drop)
    const fromDom = buildStandaloneFromCurrentDom();
    if (fromDom && isValidStandaloneBundle(fromDom)) {
      triggerHtmlBlobDownload(fromDom);
      return { ok: true };
    }

    // 3. Reconstruct self-contained HTML from deployed /assets/*.js & /assets/*.css (covers partial Netlify dist drops)
    const reconstructed = await buildSelfContainedFromLiveAssets();
    if (reconstructed) {
      triggerHtmlBlobDownload(reconstructed);
      return { ok: true };
    }

    // 4. Ultimate fallback in dev mode or AI Studio preview: direct anchor trigger for /zihnora-offline.html
    const fallbackLink = document.createElement('a');
    fallbackLink.href = `/zihnora-offline.html?t=${Date.now()}`;
    fallbackLink.download = 'ZIHNORA-Offline-App.html';
    fallbackLink.style.display = 'none';
    document.body.appendChild(fallbackLink);
    fallbackLink.click();
    window.setTimeout(() => fallbackLink.remove(), 1500);
    return { ok: true };
  } catch {
    // Ultimate fallback anchor
    try {
      const a = document.createElement('a');
      a.href = `/zihnora-offline.html?t=${Date.now()}`;
      a.download = 'ZIHNORA-Offline-App.html';
      a.click();
      return { ok: true };
    } catch {
      return { ok: false, error: 'Download failed.' };
    }
  }
}

