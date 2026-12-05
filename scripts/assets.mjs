import fs from 'node:fs/promises';
const base = 'stockfish-19-lite-single';
await fs.mkdir('public/engine', { recursive: true });
await fs.mkdir('public/licenses', { recursive: true });
for (const ext of ['js', 'wasm']) {
  await fs.copyFile('node_modules/stockfish/bin/' + base + '.' + ext, 'public/engine/' + base + '.' + ext);
}
for (const [from, to] of [
  ['stockfish/Copying.txt', 'stockfish-GPLv3.txt'],
  ['chess.js/LICENSE', 'chessjs-BSD.txt'],
  ['react-chessboard/LICENSE', 'react-chessboard-MIT.txt'],
  ['@fontsource-variable/onest/LICENSE', 'Onest-OFL.txt'],
  ['@fontsource-variable/playfair-display/LICENSE', 'Playfair-OFL.txt']
]) await fs.copyFile('node_modules/' + from, 'public/licenses/' + to);
