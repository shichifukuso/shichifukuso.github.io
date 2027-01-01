// 重い判断を引き受ける別スレッド
importScripts(...['rules.js', 'game.js', 'look.js', 'cpu.js'].map(f => f + self.location.search));
onmessage = e => { const { id, kind, g, args } = e.data; postMessage({ id, r: CPU[kind](Object.assign(Object.create(Game.prototype), g), ...args) }); };
