const { contextBridge, ipcRenderer: r } = require('electron');
contextBridge.exposeInMainWorld('api', {
  parse: t => r.invoke('parse', t), state: () => r.invoke('state'), set: s => r.invoke('set', s), do: (t, a) => r.invoke('do', t, a || {}), pos: (x, y) => r.send('pos', x, y), geo: () => r.invoke('geo'),
  mouse: on => r.send('mouse', on), focus: () => r.send('focus'), templates: () => r.invoke('templates'), callOut: () => r.send('callOut'), menu: () => r.send('menu'), drag: on => r.send('drag', on),
  on: (c, f) => { if (['open', 'settings', 'state', 'context', 'reminder', 'rest', 'voice', 'say', 'geo', 'cursor', 'hotkey', 'enroll', 'signal', 'sigset'].includes(c)) r.on(c, (e, x) => f(x)); },
});
