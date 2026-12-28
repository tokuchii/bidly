import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFileSync,readdirSync} from 'node:fs'
import {blimpPlayer,clickRipple,isUserClick} from '../app/feedback.ts'

test('Mouse, touch and keyboard activations qualify, with no duplicate label or programmatic clicks',()=>{
 const direct={isTrusted:true,button:0}
 const plain={closest:()=>null}
 for(const event of [{pointerType:'mouse',detail:1},{pointerType:'touch',detail:1},{detail:0}]){
  assert.equal(isUserClick({...direct,...event},plain),true)
 }
 const label={closest:s=>s==='label'?{control:{}}:null}
 const input={closest:s=>s==='label'?{control:{}}:s.includes('textarea')?{}:null}
 assert.equal(isUserClick(direct,label),false)
 assert.equal(isUserClick(direct,input),true)
 assert.equal(isUserClick({...direct,isTrusted:false},plain),false)
 assert.equal(isUserClick({...direct,button:2},plain),false)
 assert.equal(isUserClick(direct,{closest:s=>s.includes(':disabled')?{}:null}),false)
})

test('One blimp per click, no sound on preload or mute, no late playback after mute',async t=>{
 let starts=0,requests=0,decodes=0
 const wav=readFileSync('public/sfx/blimp.wav')
 assert.deepEqual(readdirSync('public/sfx'),['blimp.wav'])
 assert.equal(wav.toString('ascii',0,4),'RIFF')
 assert.ok(wav.byteLength<7500)
 const oldFetch=globalThis.fetch
 t.after(()=>{globalThis.fetch=oldFetch;delete globalThis.window;delete globalThis.document})
 globalThis.fetch=async url=>{
  requests++
  assert.equal(url,'/sfx/blimp.wav')
  return new Response(wav)
 }
 globalThis.document={hidden:false}
 globalThis.window={AudioContext:class {
  state='suspended'
  async resume(){await Promise.resolve();this.state='running'}
  async decodeAudioData(data){decodes++;return data}
  createGain(){return {gain:{},connect(){},disconnect(){}}}
  createBufferSource(){return {connect(){},start(){starts++}}}
  async close(){}
 }}
 const player=blimpPlayer()
 player.enable(true)
 player.prepare()
 assert.equal(starts,0)
 await player.play()
 assert.equal(starts,1)
 await Promise.all([player.play(),player.play(),player.play()])
 assert.equal(starts,4)
 const pending=player.play()
 player.enable(false)
 await pending
 await player.play()
 assert.equal(starts,4)
 player.enable(true)
 await player.play()
 assert.equal(starts,5)
 document.hidden=true
 await player.play()
 assert.equal(starts,5)
 assert.equal(requests,1)
 assert.equal(decodes,1)
 player.dispose()
})

test('Native cursors have the correct size and their fallbacks exist',()=>{
 const css=readFileSync('app/glass.css','utf8')
 for(const name of ['glass','press']){
  const base='cursor-'+name
  const svg=readFileSync('public/'+base+'.svg','utf8')
  const png=readFileSync('public/'+base+'.png')
  assert.ok(svg.includes('width="32" height="32"'))
  assert.equal(png.readUInt32BE(16),32)
  assert.equal(png.readUInt32BE(20),32)
  assert.ok(css.includes(base+'.svg')&&css.includes(base+'.png'))
 }
 assert.ok(css.includes('cursor:text'))
 assert.ok(css.includes('forced-colors:none'))
})

test('Mouse ripple respects reduced motion, keyboard input and the modal layer',t=>{
 t.after(()=>{delete globalThis.window;delete globalThis.document})
 let active=false,added=0
 globalThis.window={matchMedia:query=>({matches:active&&query.includes('prefers-reduced-motion: no-preference')}),setTimeout(){}}
 globalThis.document={createElement:()=>({style:{},setAttribute(){},addEventListener(){}})}
 const target={closest:()=>({appendChild(halo){
  assert.equal(halo.style.left,'45px')
  assert.equal(halo.style.top,'23px')
  added++
 }})}
 const mouse={detail:1,clientX:45,clientY:23}
 clickRipple(mouse,target)
 active=true
 clickRipple({...mouse,detail:0},target)
 assert.equal(added,0)
 clickRipple(mouse,target)
 assert.equal(added,1)
})
