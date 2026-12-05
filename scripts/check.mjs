import fs from 'node:fs';
import { Chess } from 'chess.js';
import assert from 'node:assert/strict';
const titles=new Set(), ids=new Set(), positions=new Set();
let lessons=0, lines=0, questions=0, openingLessons=0, openingLines=0;
const errors=[];
for (const file of fs.readdirSync('content').filter(f=>/^\d\d\.json$/.test(f))) {
  const rows=JSON.parse(fs.readFileSync('content/'+file,'utf8').replace(/^\uFEFF/,''));
  assert(rows.length>=8,file+' has fewer than 8 lessons');
  for(const [index,l] of rows.entries()) {
    const label=file+' #'+(index+1)+' '+l.title;
    try {
      assert(typeof l.title==='string' && !titles.has(l.title), 'duplicate title');
      assert(l.theory?.length>=3 && l.quiz?.length>=3 && l.need && l.note && l.theme && l.drill && l.mistake, 'incomplete');
      for(const line of [l.line,...(l.branches||[])]) {
        const board=l.fen==='start'?new Chess():new Chess(l.fen);
        for(const m of line.trim().split(/\s+/).filter(Boolean)) board.move(m,{strict:true});
        lines++;
      }
      titles.add(l.title);
      lessons++;
      questions+=l.quiz.length;
    } catch(e) {errors.push(label+' '+e.message);}
  }
}
const openingIds = new Set();
for (const side of ['white', 'black']) {
  const courses = JSON.parse(fs.readFileSync('content/openings-'+side+'.json', 'utf8'));
  for (const course of courses) {
    assert(Number.isInteger(course.id) && course.id>=81 && course.id<=99 && !openingIds.has(course.id), 'invalid opening course ID');
    assert(course.title && course.summary && course.lessons.length>=2, 'incomplete opening course '+course.id);
    openingIds.add(course.id);
    for (const [index, unit] of course.lessons.entries()) {
      try {
        assert(unit.title && !titles.has(unit.title), 'missing or duplicate title');
        assert(unit.setup && unit.line && unit.branches.length && unit.theory.length>=3, 'missing opening positions or theory');
        assert(unit.goal && unit.drill && unit.mistake && unit.note && unit.prompt, 'incomplete opening lesson');
        assert(unit.quiz.length>=3 && unit.quiz.every(answer=>answer.length===5 && answer.every(Boolean) &&
          new Set(answer.slice(1,4)).size===3), 'incomplete opening questions');
        for (const continuation of [unit.line, ...unit.branches]) {
          const board = new Chess();
          for (const move of (unit.setup+' '+continuation).split(/\s+/)) board.move(move, {strict:true});
          openingLines++;
        }
        titles.add(unit.title);
        openingLessons++;
      } catch (error) {
        errors.push('Opening '+course.id+' #'+(index+1)+' '+error.message);
      }
    }
  }
}
assert(openingIds.size>10, 'expected more than 10 opening courses');
let puzzles=0;
if(fs.existsSync('data/puzzles.json')) {
  for(const [id,fen,line] of JSON.parse(fs.readFileSync('data/puzzles.json','utf8'))) {
    assert(!ids.has(id),'duplicate puzzle '+id);
    const key=fen.split(' ').slice(0,4).join(' ');
    assert(!positions.has(key),'duplicate position '+id);
    const board=new Chess(fen);
    for(const move of line.split(' ')) board.move({from:move.slice(0,2),to:move.slice(2,4),promotion:move.slice(4)||undefined});
    ids.add(id);positions.add(key);puzzles++;
  }
}
console.log(JSON.stringify({modules:fs.readdirSync('content').filter(f=>/^\d\d\.json$/.test(f)).length,lessons,lines,authoredQuestions:questions,openingCourses:openingIds.size,openingLessons,openingLines,puzzles}));
if(errors.length){console.error(errors.join('\n'));process.exitCode=1;}
