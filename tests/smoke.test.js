const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');
const SRC = path.resolve(__dirname, '../src');
const sleep = ms => new Promise(r => setTimeout(r, ms));

function makeDom(page, mode, scripts) {
  let html = fs.readFileSync(path.join(SRC, page), 'utf8').replace(/<script src="[^"]*"><\/script>/g, '');
  const dom = new JSDOM(html, { url: 'http://localhost/', runScripts: 'dangerously', pretendToBeVisual: true });
  dom.window.APP_MODE = mode;
  scripts.forEach(s => dom.window.eval(fs.readFileSync(path.join(SRC, 'assets', s), 'utf8')));
  dom.window.document.dispatchEvent(new dom.window.Event('DOMContentLoaded', { bubbles: true }));
  return dom;
}
const txt = d => d.window.document.querySelector('.content').textContent.replace(/\s+/g, ' ').trim();
const echo = d => d.window.document.getElementById('inputEcho').textContent.replace(/\s+/g, ' ').trim();
function click(d, sel){ const el=d.window.document.querySelector(sel); if(!el) throw new Error('no '+sel); el.dispatchEvent(new d.window.MouseEvent('click',{bubbles:true})); }
const key=(d,k)=>click(d,`.numPad .btn[data-key="${k}"]`);
function type(d, s){ for (const c of s) key(d, c); }
const send=d=>click(d,'.actionsPad [data-action="send"]');
const back=d=>click(d,'.actionsPad [data-action="back"]');
const home=d=>d.window.goHome();
async function shortcut(d, digit) { key(d,'*'); await sleep(40); key(d,digit); await sleep(60); }

let crash = false, steps = 0;
async function guard(name, fn){ try { await fn(); } catch(e){ crash = true; console.log('  CRASH '+name+': '+e.message); } }

(async () => {
  // ---------- BASELINE branches ----------
  let d = makeDom('index.html','baseline',['main.js','mpesa_flow.js']); await sleep(30);

  await guard('withdraw', async () => {
    home(d); await sleep(5); key(d,'2'); await sleep(5); key(d,'1'); await sleep(5);
    type(d,'12345'); send(d); await sleep(30);
    type(d,'500'); send(d); await sleep(30);
    key(d,'1'); await sleep(5); type(d,'1234'); send(d); await sleep(60);
    steps++; console.log('  withdraw ->', txt(d).slice(0,40));
  });

  await guard('airtime self', async () => {
    home(d); await sleep(5); key(d,'3'); await sleep(5); key(d,'1'); await sleep(5);
    type(d,'100'); send(d); await sleep(20); key(d,'1'); await sleep(5);
    type(d,'1234'); send(d); await sleep(60);
    steps++; console.log('  airtime ->', txt(d).slice(0,40));
  });

  await guard('airtime other', async () => {
    home(d); await sleep(5); key(d,'3'); await sleep(5); key(d,'2'); await sleep(5);
    type(d,'0722333444'); send(d); await sleep(20);
    type(d,'50'); send(d); await sleep(20); key(d,'1'); await sleep(5);
    type(d,'1234'); send(d); await sleep(60);
    steps++; console.log('  airtime-other ->', txt(d).slice(0,40));
  });

  await guard('paybill', async () => {
    home(d); await sleep(5); key(d,'4'); await sleep(5); key(d,'1'); await sleep(5);
    type(d,'888880'); send(d); await sleep(10); type(d,'123456'); send(d); await sleep(10);
    type(d,'300'); send(d); await sleep(20); key(d,'1'); await sleep(5);
    type(d,'1234'); send(d); await sleep(60);
    steps++; console.log('  paybill ->', txt(d).slice(0,40));
  });

  await guard('till', async () => {
    home(d); await sleep(5); key(d,'4'); await sleep(5); key(d,'2'); await sleep(5);
    type(d,'987654'); send(d); await sleep(10); type(d,'250'); send(d); await sleep(20);
    key(d,'1'); await sleep(5); type(d,'1234'); send(d); await sleep(60);
    steps++; console.log('  till ->', txt(d).slice(0,40));
  });

  await guard('account/balance', async () => {
    home(d); await sleep(5); key(d,'5'); await sleep(5); key(d,'1'); await sleep(10);
    steps++; console.log('  balance ->', txt(d).slice(0,40));
  });

  await guard('change pin', async () => {
    home(d); await sleep(5); key(d,'5'); await sleep(5); key(d,'3'); await sleep(5);
    key(d,'1'); await sleep(5); type(d,'1111'); send(d); await sleep(10);
    type(d,'2222'); send(d); await sleep(10); type(d,'2222'); send(d); await sleep(20);
    steps++; console.log('  change-pin ->', txt(d).slice(0,40));
  });

  await guard('recent contacts', async () => {
    home(d); await sleep(5); key(d,'1'); await sleep(5); key(d,'2'); await sleep(10);
    steps++; console.log('  recent ->', txt(d).slice(0,40));
  });

  await guard('invalid menu option', async () => {
    home(d); await sleep(5); key(d,'9'); await sleep(10); // option 9 doesn't exist
    steps++; console.log('  invalid-option toast shown');
  });

  await guard('physical keyboard', async () => {
    home(d); await sleep(5);
    d.window.document.dispatchEvent(new d.window.KeyboardEvent('keydown',{key:'1',bubbles:true}));
    await sleep(5);
    d.window.document.dispatchEvent(new d.window.KeyboardEvent('keydown',{key:'1',bubbles:true}));
    await sleep(5);
    for (const c of '0712345678') d.window.document.dispatchEvent(new d.window.KeyboardEvent('keydown',{key:c,bubbles:true}));
    await sleep(10);
    d.window.document.dispatchEvent(new d.window.KeyboardEvent('keydown',{key:'Backspace',bubbles:true}));
    await sleep(5);
    steps++; console.log('  keyboard echo ->', echo(d));
  });

  // ---------- ENHANCED branches ----------
  let e = makeDom('enhanced_index.html','enhanced',['main.js','enhanced_flow.js']); await sleep(30);

  await guard('settings toggles', async () => {
    key(e,'7'); await sleep(10);  // Settings
    key(e,'1'); await sleep(10);  // toggle language
    key(e,'2'); await sleep(10);  // cycle font
    key(e,'3'); await sleep(10);  // toggle contrast
    key(e,'4'); await sleep(10);  // toggle voice
    steps++; console.log('  settings ->', txt(e).slice(0,50));
    back(e); await sleep(10);
  });

  await guard('enhanced send (combined confirm+PIN)', async () => {
    home(e); await sleep(10); key(e,'1'); await sleep(10);
    type(e,'0712345678'); send(e); await sleep(15);
    type(e,'1000'); send(e); await sleep(15);
    const combined = /Confirm Send Money/.test(txt(e));
    type(e,'1234'); send(e); await sleep(1750);
    steps++; console.log('  send combined='+combined+' ->', txt(e).slice(0,40));
  });

  await guard('enhanced withdraw flow', async () => {
    home(e); await sleep(10); key(e,'2'); await sleep(10); key(e,'1'); await sleep(10);
    type(e,'99999'); send(e); await sleep(15); type(e,'1000'); send(e); await sleep(15);
    type(e,'1234'); send(e); await sleep(1750);
    steps++; console.log('  enhanced withdraw ->', txt(e).slice(0,40));
  });

  await guard('enhanced airtime', async () => {
    home(e); await sleep(10); key(e,'3'); await sleep(10); key(e,'1'); await sleep(10);
    type(e,'100'); send(e); await sleep(15);
    type(e,'1234'); send(e); await sleep(1750);
    steps++; console.log('  enhanced airtime ->', txt(e).slice(0,40));
  });

  await guard('enhanced paybill', async () => {
    home(e); await sleep(10); key(e,'4'); await sleep(10); key(e,'1'); await sleep(10);
    type(e,'888880'); send(e); await sleep(10);
    type(e,'123456'); send(e); await sleep(10);
    type(e,'300'); send(e); await sleep(10);
    type(e,'1234'); send(e); await sleep(1750);
    steps++; console.log('  enhanced paybill ->', txt(e).slice(0,40));
  });

  await guard('enhanced till', async () => {
    home(e); await sleep(10); key(e,'4'); await sleep(10); key(e,'2'); await sleep(10);
    type(e,'987654'); send(e); await sleep(10);
    type(e,'250'); send(e); await sleep(10);
    type(e,'1234'); send(e); await sleep(1750);
    steps++; console.log('  enhanced till ->', txt(e).slice(0,40));
  });

  await guard('fuliza shortcut', async () => {
    home(e); await sleep(10);
    await shortcut(e,'1'); key(e,'1'); await sleep(10);
    type(e,'500'); send(e); await sleep(10);
    type(e,'1234'); send(e); await sleep(1750);
    steps++; console.log('  fuliza ->', txt(e).slice(0,40));
  });

  await guard('repeat last payment', async () => {
    home(e); await sleep(10);
    await shortcut(e,'4');
    const ok = /Confirm/.test(txt(e)) && /Enter M-PESA PIN/.test(txt(e));
    steps++; console.log('  repeat ok='+ok+' ->', txt(e).slice(0,50));
  });

  await guard('resume token roundtrip', async () => {
    home(e); await sleep(10); key(e,'1'); await sleep(10);
    key(e,'*'); await sleep(20); key(e,'*'); await sleep(30); // pause
    const paused = /Session Paused/.test(txt(e));
    const token = e.window.EnhancementEngine.checkResumeToken();
    let resumed = false;
    if (token) { await e.window.EnhancementEngine.resumeSession(token); await sleep(30); resumed = true; }
    steps++; console.log('  pause shown='+paused+' resumeOk='+resumed+' ->', txt(e).slice(0,40));
  });

  console.log(`\nSMOKE: ${steps} branches exercised, crash=${crash}`);
  process.exit(crash ? 1 : 0);
})().catch(err => { console.error('HARNESS ERROR', err); process.exit(2); });
