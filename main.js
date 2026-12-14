const { app, BrowserWindow, Menu, shell, dialog, session } = require('electron');
const { autoUpdater } = require('electron-updater');
const path = require('path');

if (!app.requestSingleInstanceLock()) { app.quit(); }

let win;
function create() {
  Menu.setApplicationMenu(null);
  // YouTube embeds need a Referer; pages loaded from a local file have none
  session.defaultSession.webRequest.onBeforeSendHeaders({ urls: ['*://*.youtube.com/*', '*://*.youtube-nocookie.com/*'] }, (d, cb) => {
    const h = d.requestHeaders; const r = h['Referer'] || h['referer'];
    if (!r || /^file:/i.test(r)) h['Referer'] = 'https://archive.local/';
    cb({ requestHeaders: h });
  });
  win = new BrowserWindow({
    width: 1366, height: 820, minWidth: 900, minHeight: 600,
    backgroundColor: '#F5F5F5', title: '(archive)', autoHideMenuBar: true,
    icon: path.join(__dirname, 'build', 'icon.png'),
    webPreferences: { contextIsolation: true, spellcheck: false }
  });
  win.loadFile(path.join(__dirname, 'src', 'index.html'));
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e, url) => {
    if (/^https?:/i.test(url)) { e.preventDefault(); shell.openExternal(url); }
  });
}

function setupUpdates() {
  if (!app.isPackaged) return;
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.on('update-downloaded', (info) => {
    dialog.showMessageBox(win, {
      type: 'info', buttons: ['지금 다시 시작', '나중에'], defaultId: 0, cancelId: 1,
      title: '(archive)', message: '새 버전(' + info.version + ')이 준비됐어요',
      detail: '지금 다시 시작하면 바로 새 버전으로 열려요. 나중에를 고르면 앱을 끌 때 자동으로 바뀌어요.'
    }).then((r) => { if (r.response === 0) autoUpdater.quitAndInstall(); });
  });
  autoUpdater.on('error', () => {});
  const check = () => autoUpdater.checkForUpdates().catch(() => {});
  check();
  setInterval(check, 6 * 60 * 60 * 1000);
}

app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.whenReady().then(() => {
  create();
  setupUpdates();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) create(); });
});
app.on('window-all-closed', () => app.quit());
