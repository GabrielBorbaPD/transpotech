// Aquece o cache do /_next/image depois do deploy, para o primeiro cliente não esperar a otimização.
// Uso: node tools/aquecer-imagens.mjs [url-base]   (padrão http://localhost:3031)
// Sem navegador: lê o HTML de cada página do sitemap e baixa, para as larguras 375, 768 e 1440,
// a variante do srcset que o navegador escolheria (sizes avaliado com DPR 1 e 2). Roda duas passadas
// e imprime o tempo de cada uma; na segunda, as imagens saem do cache.
const BASE = (process.argv[2] || "http://localhost:3031").replace(/\/$/, "");
const VIEWPORTS = [375, 768, 1440];
const DPRS = [1, 2];

// sizes: "(min-width: 1024px) 55vw, 100vw" e variações com calc((100vw - 128px) * 1.13).
function slotWidth(sizes, vw) {
  for (const part of sizes.split(/,(?![^(]*\))/)) {
    const m = part.trim().match(/^(?:\((?:min|max)-width:\s*(\d+)px\)\s+)?(.+)$/);
    if (!m) continue;
    const cond = part.trim().match(/^\((min|max)-width:\s*(\d+)px\)/);
    if (cond && (cond[1] === "min" ? vw < +cond[2] : vw > +cond[2])) continue;
    const v = m[2].trim().replace(/100vw/g, `${vw}px`).replace(/(\d+(?:\.\d+)?)vw/g, (_, n) => `${(vw * +n) / 100}px`);
    const expr = v.replace(/^calc/, "").replace(/px/g, "");
    if (!/^[\d\s.+\-*/()]+$/.test(expr)) continue;
    return Function(`return (${expr})`)();
  }
  return vw;
}

function candidates(srcset) {
  return srcset.split(/,\s+(?=\/_next)/).map((c) => {
    const [url, d] = c.trim().split(/\s+/);
    return { url: url.replace(/&amp;/g, "&"), w: d?.endsWith("w") ? parseInt(d) : null, x: d?.endsWith("x") ? parseFloat(d) : 1 };
  });
}

function pick(cands, slot, dpr) {
  const withW = cands.filter((c) => c.w).sort((a, b) => a.w - b.w);
  if (withW.length) return (withW.find((c) => c.w >= slot * dpr) || withW[withW.length - 1]).url;
  return (cands.find((c) => c.x === dpr) || cands[cands.length - 1]).url;
}

async function pages() {
  const xml = await (await fetch(`${BASE}/sitemap.xml`)).text();
  return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
}

async function pass(paths) {
  const t0 = performance.now();
  const urls = new Set();
  for (const p of paths) {
    const html = await (await fetch(BASE + p)).text();
    for (const tag of html.matchAll(/<img\b[^>]*>/g)) {
      const srcset = tag[0].match(/\bsrcSet="([^"]+)"|\bsrcset="([^"]+)"/i);
      if (!srcset) continue;
      const sizes = (tag[0].match(/\bsizes="([^"]+)"/i) || [])[1] || "100vw";
      const cands = candidates(srcset[1] || srcset[2]);
      for (const vw of VIEWPORTS) for (const dpr of DPRS) urls.add(pick(cands, slotWidth(sizes, vw), dpr));
    }
  }
  let falhas = 0;
  const lista = [...urls];
  for (let i = 0; i < lista.length; i += 6) {
    await Promise.all(
      lista.slice(i, i + 6).map(async (u) => {
        const r = await fetch(new URL(u, BASE));
        await r.arrayBuffer();
        if (!r.ok) {
          falhas++;
          console.error(`  ${r.status} ${u.slice(0, 120)}`);
        }
      }),
    );
  }
  return { paginas: paths.length, imagens: lista.length, falhas, segundos: +((performance.now() - t0) / 1000).toFixed(1) };
}

const paths = await pages();
console.log("1ª passada", await pass(paths));
console.log("2ª passada", await pass(paths));
