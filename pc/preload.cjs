// Compteur de fluidité, propre à la version PC d'essai (le jeu lui-même n'est pas modifié).
// Le jeu ne redessine l'écran que quand quelque chose bouge : on ne mesure donc que les images
// réellement dessinées (repérées par l'effacement de l'image par la 3D), et pour chacune le temps
// jusqu'à l'image suivante. Touche F3 pour cacher ou montrer le compteur.
const { webFrame, contextBridge, ipcRenderer } = require('electron');

// Ce que le menu principal du jeu peut demander à la fenêtre : rien d'autre.
contextBridge.exposeInMainWorld('kenbuPC', {
  quitter: () => ipcRenderer.send('kenbu:quitter'),
  plein: (oui) => ipcRenderer.send('kenbu:plein', !!oui),
  estPlein: () => ipcRenderer.sendSync('kenbu:est-plein') === true,
});

webFrame.executeJavaScript(`(() => {
  let drew = false;
  for (const C of [window.WebGL2RenderingContext, window.WebGLRenderingContext]) {
    if (!C) continue;
    const clear = C.prototype.clear;
    C.prototype.clear = function (m) { drew = true; return clear.call(this, m); };
  }
  const samples = []; // [instant, durée] des images dessinées
  let prev = 0, prevDrew = false;
  const tick = (t) => {
    if (prev && prevDrew) { const d = t - prev; if (d < 10000) samples.push([t, d]); }
    prev = t; prevDrew = drew; drew = false;
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  const start = () => {
    const box = document.createElement('div');
    box.style.cssText = 'position:fixed;left:50%;bottom:4px;transform:translateX(-50%);z-index:99999;'
      + 'font:12px/1.3 system-ui,sans-serif;color:#e3d9c0;background:rgba(29,32,35,.8);padding:3px 9px;'
      + 'border-radius:6px;pointer-events:none;white-space:nowrap;display:none'; // caché tant qu'on n'appuie pas sur F3
    document.body.appendChild(box);
    let carte = 'inconnue';
    try {
      const gl = document.createElement('canvas').getContext('webgl2');
      const dbg = gl && gl.getExtension('WEBGL_debug_renderer_info');
      if (dbg) carte = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)).replace(/^ANGLE \\((.*)\\)$/, '$1');
    } catch {}
    window.kenbuMesure = () => { // aussi lisible par les tests
      const now = performance.now();
      while (samples.length && samples[0][0] < now - 10000) samples.shift();
      if (samples.length < 2) return null;
      const ds = samples.map(s => s[1]).sort((a, b) => a - b);
      const moy = ds.reduce((a, b) => a + b, 0) / ds.length;
      const p95 = ds[Math.floor(ds.length * 0.95)];
      return { ips: Math.round(1000 / moy), pire: Math.round(1000 / p95), images: ds.length, carte };
    };
    setInterval(() => {
      const m = window.kenbuMesure();
      box.textContent = (m ? m.ips + ' images/s (moments lents : ' + m.pire + ')' : 'image fixe')
        + ' – carte graphique : ' + carte + ' – F3 cacher';
    }, 1000);
    addEventListener('keydown', (e) => { if (e.key === 'F3') box.style.display = box.style.display === 'none' ? '' : 'none'; });
  };
  if (document.body) start(); else addEventListener('DOMContentLoaded', start);
})();`);
