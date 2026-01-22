
const { app, BrowserWindow } = require('electron');
const path = require('path');

function createWindow() {
  const win = new BrowserWindow({
    width: 1400,
    height: 900,
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false
    },
    // Adding a nice icon for the window if available
    // icon: path.join(__dirname, 'icon.png')
  });

  // Remove the default menu for a cleaner "App" look
  win.setMenuBarVisibility(false);

  // In development, load the vite dev server
  // In production, load the built index.html
  // For this setup, we will try to load localhost first (dev), then fall back to file
  
  // NOTE: When running locally with 'npm run electron', ensure 'npm run dev' is running or build the app first.
  // For a simple 'double click' build, you would typically use electron-builder.
  
  // Simple loading strategy:
  // If you are developing, uncomment the loadURL line:
  // win.loadURL('http://localhost:5173');
  
  // If you have built the app using 'npm run build':
  win.loadFile(path.join(__dirname, 'index.html'));
}

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
