import { Chess } from 'chess.js';
import fs from 'node:fs';
import { createZstdDecompress } from 'node:zlib';
import { parse } from 'csv-parse';
import { Readable } from 'node:stream';

const source = 'https://database.lichess.org/lichess_db_puzzle.csv.zst';
const localArchive = process.argv[2];
const target = Number(process.argv[3] || 12000);
if (!Number.isSafeInteger(target) || target < 10000 || target > 50000) throw Error('Provide a count from 10000 to 50000');
const response = localArchive ? null : await fetch(source, { signal: AbortSignal.timeout(180000) });
if (response && !response.ok) throw Error('Lichess returned ' + response.status);
const input = localArchive ? fs.createReadStream(localArchive) : Readable.fromWeb(response.body);
const unzip = createZstdDecompress();
const csv = parse({ columns: true, skip_empty_lines: true });
input.on('error', error => csv.destroy(error));
unzip.on('error', error => csv.destroy(error));
input.pipe(unzip).pipe(csv);
const rows = [];
const unique = new Set();
const categories = new Map();
for await (const row of csv) {
  const {PuzzleId:id,FEN:fen,Moves:moves,Rating:rating,Popularity:popularity,NbPlays:plays,Themes:tags,GameUrl:url} = row;
  if (+popularity < 70 || +plays < 70 || !rating || +rating < 650 || +rating > 2900) continue;
  const theme = tags.split(' ');
  const key = fen.split(' ').slice(0,4).join(' ');
  const bucket = Math.floor(+rating / 200);
  const count = categories.get(bucket) || 0;
  if (count >= Math.ceil(target/10) * (bucket < 5 ? .65 : 1.65) || unique.has(key)) continue;
  try {
    const game = new Chess(fen);
    const line = moves.split(' ');
    if (line.length < 2) continue;
    for (const move of line) game.move({from:move.slice(0,2),to:move.slice(2,4),promotion:move.slice(4)||undefined});
    rows.push([id,fen,moves,+rating,tags,url]);
    unique.add(key);
    categories.set(bucket,count+1);
    if (rows.length === target) break;
  } catch { continue; }
}
input.destroy();
unzip.destroy();
if (rows.length < target) throw Error('Only ' + rows.length + ' puzzles passed validation');
fs.mkdirSync('data',{recursive:true});
fs.writeFileSync('data/puzzles.json',JSON.stringify(rows));
console.log(JSON.stringify({validated:rows.length,buckets:Object.fromEntries(categories),source,license:'CC0'}));
