// AI同士の自動対戦を別スレッドで進める
importScripts('rules.js', 'game.js', 'look.js', 'cpu.js', 'arena.js');
onmessage = async e => { const { seats, rounds, seed, i } = e.data; postMessage(await ARENA.one(seats, rounds, seed, i)); };
