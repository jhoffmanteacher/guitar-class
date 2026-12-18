// tools/song-build/meters-test.mjs: unit test of remeter() (meters.mjs). node tools/song-build/meters-test.mjs; exit 1 on a failure.
import { remeter } from './meters.mjs';
let pass=0, fail=0; const ok=(c,m)=>{ if(c) pass++; else { fail++; console.log('FAIL', m); } };
// 6/8 song (2 big beats a bar), bar = 1.5 s; 12 measured bars; bt has 13 edges
const bt=[...Array(13)].map((_,i)=>+(1+i*1.5).toFixed(3));
const S={beatsPerBar:2,countSix:true,barTimes:bt};
const ch=(n,b)=>({name:n,beats:b});
// riff 4 bars of 6/8 = 8 pulses -> 2 bars of 4/4; verse 6 bars 6/8; outro 2 bars 6/8 -> 1 bar 4/4
const secs=[{label:'Riff',fromBar:1,bars:4,meter:'4/4',notes_:[ch('D',4),ch('A',4)]},
 {label:'Verse',fromBar:5,bars:6,notes_:[ch('Am',2),ch('G',4/3),ch('F',2/3),ch('C',8)]},
 {label:'Out',fromBar:11,bars:2,meter:'4/4',notes_:[ch('D',4)]}];
let R=remeter(S,secs);
ok(!R.refusals.length, 'refusals '+R.refusals);
ok(JSON.stringify(R.secs.map(s=>[s.fromBar,s.bars]))==='[[1,2],[3,6],[9,1]]','layout '+JSON.stringify(R.secs.map(s=>[s.fromBar,s.bars])));
ok(R.top.beatsPerBar===4 && !R.top.countSix,'top');
ok(JSON.stringify(R.meterChanges)==='[{"bar":3,"beatsPerBar":2,"countSix":true},{"bar":9,"beatsPerBar":4}]','changes '+JSON.stringify(R.meterChanges));
ok(R.barTimes.length===10,'edges '+R.barTimes.length);
ok(JSON.stringify(R.barTimes)===JSON.stringify([1,4,7,8.5,10,11.5,13,14.5,16,19]),'times '+JSON.stringify(R.barTimes));
// last edge must be the song's end
ok(R.barTimes[R.barTimes.length-1]===bt[12],'end');
// off-grid: a chord at 0.25 of a 4/4 beat -> refused
R=remeter(S,[{...secs[0],notes_:[ch('D',0.25),ch('A',7.75)]},secs[1],secs[2]]); ok(R.refusals.length===1 && /between two eighths/.test(R.refusals[0]),'offgrid '+R.refusals);
// 6/8 grid: third of a big beat is fine, half is not
R=remeter(S,[secs[0],{...secs[1],notes_:[ch('Am',1/3),ch('G',11+2/3)]},secs[2]]); ok(!R.refusals.length,'third ok '+R.refusals);
// odd number of 6/8 bars into 4/4 -> refused
R=remeter(S,[{...secs[0],bars:3},{...secs[1],fromBar:4,bars:7},secs[2]]); ok(R.refusals.some(r=>/not a whole number/.test(r)),'whole '+R.refusals);
// gap -> refused
R=remeter(S,[secs[0],{...secs[1],fromBar:6,bars:5},secs[2]]); ok(R.refusals.some(r=>/back to back/.test(r)),'gap');
// no meter -> unchanged
R=remeter(S,[{...secs[0],meter:undefined},secs[1],{...secs[2],meter:'6/8'}]); ok(R.meterChanges===null && R.barTimes===bt,'one meter');
// bad meter / rhythm / no beat map
ok(remeter(S,[{...secs[0],meter:'2/4'}]).refusals.length===1,'2/4');
ok(remeter({...S,rhythm:'x'},secs).refusals.some(r=>/rhythm/.test(r)),'rhythm');
ok(/beat map/.test(remeter({...S,barTimes:null},secs).refusals[0]),'no bt, no grid');
// a steady grid (anchor 1, 6/8 at felt '240 / 3' = 80 big beats a minute, a bar 1.5 s) becomes a beat map
R=remeter({beatsPerBar:2,countSix:true,anchor:1,feltBpm:'240 / 3'},secs); ok(!R.refusals.length && JSON.stringify(R.barTimes)===JSON.stringify([1,4,7,8.5,10,11.5,13,14.5,16,19]),'grid '+JSON.stringify(R.barTimes||R.refusals));
// 4/4 song with a 3/4 section: bars 1-2 4/4, 3-5 (12 pulses -> 4 bars 3/4), 6 4/4
const bt4=[0,2,4,6,8,10,12]; const S4={beatsPerBar:4,barTimes:bt4};
R=remeter(S4,[{label:'A',fromBar:1,bars:2,notes_:[ch('C',8)]},{label:'W',fromBar:3,bars:3,meter:'3/4',notes_:[ch('G',3),ch('D',9)]},{label:'B',fromBar:6,bars:1,notes_:[ch('C',4)]}]);
ok(!R.refusals.length,'34 '+R.refusals);
ok(JSON.stringify(R.barTimes)==='[0,2,4,5.5,7,8.5,10,12]','34 times '+JSON.stringify(R.barTimes));
ok(JSON.stringify(R.meterChanges)==='[{"bar":3,"beatsPerBar":3},{"bar":7,"beatsPerBar":4}]','34 ch '+JSON.stringify(R.meterChanges));
console.log(`remeter: ${pass} passed, ${fail} failed`);
process.exitCode = fail ? 1 : 0;
