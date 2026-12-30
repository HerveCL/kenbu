// Kenbu – version PC (essai avant Steam).
// Le jeu est le même que la version web : le dossier `jeu/` est une copie de `dist/`.
// Il est servi par une adresse interne app://kenbu/ (et non file://) pour que les
// chargements d'images, de sols et de figurines marchent comme sur le web.
const { app, BrowserWindow, protocol, net, Menu, ipcMain } = require('electron');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, codeCache: true } },
]);

// Carte graphique : toujours la plus puissante sur les portables à deux puces.
app.commandLine.appendSwitch('force_high_performance_gpu');
// Le jeu ne va jamais sur internet : pas de recherche de modules du navigateur.
app.commandLine.appendSwitch('disable-component-update');

// Une seule fenêtre à la fois : deux jeux ouverts se partageraient les mêmes parties gardées.
if (!app.requestSingleInstanceLock()) app.quit();
app.on('second-instance', () => {
  const [w] = BrowserWindow.getAllWindows();
  if (w) { if (w.isMinimized()) w.restore(); w.focus(); }
});

const JEU = path.join(__dirname, 'jeu');

function fenetre() {
  const win = new BrowserWindow({
    width: 1600, height: 900, minWidth: 1100, minHeight: 640,
    backgroundColor: '#1d2023', title: 'Kenbu – La Guerre des clans',
    icon: path.join(JEU, 'icon-512.png'),
    autoHideMenuBar: true, show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true, nodeIntegration: false, sandbox: true,
      backgroundThrottling: false,
      spellcheck: false, // sinon le correcteur d'orthographe va chercher un dictionnaire sur internet
      autoplayPolicy: 'no-user-gesture-required', // la voix de l'ouverture part sans attendre un clic
    },
  });
  win.once('ready-to-show', () => { win.maximize(); win.show(); });
  // F11 : plein écran ; F12 : outils de développement (pour le diagnostic).
  win.webContents.on('before-input-event', (e, input) => {
    if (input.type !== 'keyDown') return;
    if (input.key === 'F11') { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); }
    if (input.key === 'F12') { win.webContents.toggleDevTools(); e.preventDefault(); }
  });
  // Aucun lien ne quitte le jeu.
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('app://kenbu/')) e.preventDefault(); });
  win.loadURL('app://kenbu/index.html');
}

app.whenReady().then(() => {
  if (!app.hasSingleInstanceLock()) return;
  Menu.setApplicationMenu(null);
  protocol.handle('app', (req) => {
    const u = new URL(req.url);
    const rel = decodeURIComponent(u.pathname).replace(/^\/+/, '') || 'index.html';
    const f = path.normalize(path.join(JEU, rel));
    if (!f.startsWith(JEU + path.sep)) return new Response('interdit', { status: 403 });
    return net.fetch(pathToFileURL(f).toString());
  });
  fenetre();
});

// Menu principal du jeu : « Quitter » et « Plein écran » (préférés à ceux de la page : Échap reste libre pour le menu).
ipcMain.on('kenbu:quitter', () => app.quit());
ipcMain.on('kenbu:plein', (e, oui) => { const w = BrowserWindow.fromWebContents(e.sender); if (w) w.setFullScreen(!!oui); });
ipcMain.on('kenbu:est-plein', (e) => { const w = BrowserWindow.fromWebContents(e.sender); e.returnValue = !!w && w.isFullScreen(); });

app.on('window-all-closed', () => app.quit());
