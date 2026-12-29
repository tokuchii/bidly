import {test} from 'node:test'
import assert from 'node:assert/strict'
import {PGlite} from '@electric-sql/pglite'
import {randomBytes,randomUUID} from 'node:crypto'
import {readFileSync,readdirSync} from 'node:fs'
import {normalizeHandle,ticket,openLogin,protectLogin} from '../app/handles.ts'
import {newPair,sendBox,readBox,seal,credentials,unseal} from '../app/messenger.ts'

test('Confirmed Auth identity owns exactly one private profile, thread and bidding history',async t=>{
 process.env.BIDLY_GATE_KEY=randomBytes(40).toString('hex')
 const db=await PGlite.create()
 t.after(()=>db.close())
 const users=Array.from({length:4},()=>randomUUID())
 await db.exec(`create role anon;create role authenticated;create role bidly_runtime;
 create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,deleted_at timestamptz,banned_until timestamptz,is_anonymous boolean default false);
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 `+readdirSync('supabase/migrations').sort().map(s=>readFileSync('supabase/migrations/'+s,'utf8')).join('\n'))
 for(const [n,uid] of users.entries())await db.query('insert into auth.users(id,email,email_confirmed_at)values($1,$2,$3)',[uid,'m'+n+'@example.invalid',n===3?null:new Date()])
 const q=async(sql,args=[])=>(await db.query('select '+sql+' as val',args)).rows[0].val
 const as=async i=>{
   await db.exec('reset role;set role '+(i===null?'anon':'authenticated'))
   await q("set_config('request.jwt.claim.sub',$1,false)",[users[i]||''])
 }
 const id=randomUUID(), profile=(pub=null)=>q('public.bidly_profile($1)',[pub]), feed=()=>q('public.bidly_feed($1)',[id])
 const mutate=p=>q('public.bidly_write($1,$2)',[id,p])
 const join=(name,uid,pub)=>q('public.bidly_join($1,$2,$3,$4)',[name,ticket(name),protectLogin(name,uid,'verified@example.invalid'),pub])
 const me=()=>q('public.bidly_me()')
 const resolve=token=>q('public.bidly_sealed_login($1)',[token])
 const pass=c=>q('public.bidly_pass($1)',[c])
 const photo=(c,k=null)=>q('public.bidly_photo($1,$2)',[c,k])
 await as(null)
 await assert.rejects(me(),/permission denied/)
 await assert.rejects(join('member1',users[0],null),/permission denied/)
 await assert.rejects(profile(),/permission denied/)
 await assert.rejects(feed(),/permission denied/)
 await assert.rejects(mutate({action:'share'}),/permission denied/)
 await assert.rejects(q('(select count(*) from bidly.members)'),/permission denied/)
 await as(3)
 assert.equal((await profile()).status,401)
 assert.equal((await join('notverified',users[3],null)).status,401)
 assert.equal((await feed()).status,401)
 const members=[]
 for(let i=0;i<3;i++){
   await as(i)
   await assert.rejects(q("bidly.bidly_auth('{}')"),/permission denied/)
   await assert.rejects(q('(select count(*) from bidly.identities)'),/permission denied/)
   assert.equal(await profile(),null)
   assert.equal((await profile('bad key')).status,400)
   const pair=await credentials(users[i],randomUUID())
   if(i===1){
    assert.equal((await join('member0',users[i],pair.pub)).status,409)
    assert.equal(await me(),null)
   }
   const joined=await join('member'+i,users[i],pair.pub)
   assert.equal(joined.username,'member'+i)
   assert.deepEqual(await me(),joined)
   assert.equal((await join('newname',users[i],pair.pub)).status,409)
   const member=await profile(pair.pub)
   assert.equal(member.pub,pair.pub)
   assert.deepEqual(await profile(randomBytes(32).toString('base64')),member)
   assert.equal(Object.keys(member).length,2)
   members.push({...member,secret:pair.secret})
 }
 const [seller,buyer,other]=members
 await as(0)
 const image=Buffer.alloc(75,0xff);image[1]=216;image[74]=217
 const listing={action:'create',seller:other.id,images:[image.toString('base64')],duration:30,title:'Camera',opening:100,step:10,description:'A full test item',category:'Electronics',condition:'Good',location:'Manila',delivery:'Meetup only',currency:'PHP'}
 assert.equal((await mutate({...listing,images:[]})).status,400)
 assert.equal((await mutate({...listing,duration:-1})).status,400)
 await assert.rejects(q('(select count(*) from bidly.lot_areas)'),/permission denied/)
 assert.equal((await mutate({...listing,area:{lat:91,lng:0,cityOnly:false}})).status,400)
 assert.equal((await mutate({...listing,area:{lat:14.599512,lng:120.984231,cityOnly:false}})).id,id)
 const state=await feed()
 assert.deepEqual(state.detail.lot.area,{lat:14.6,lng:120.98,cityOnly:false})
 assert.deepEqual(state.lots[0].area,state.detail.lot.area)
 assert.ok(!JSON.stringify(state).includes('14.599512'))
 assert.equal((await feed()).detail.lot.seller,seller.id)
 const {code}=await mutate({action:'share'})
 await as(1)
 const body=seal('Can I collect it?',id,buyer.id,seller.id,seller.pub,buyer.secret)
 assert.ok((await mutate({action:'message',peer:seller.id,body})).ok)
 assert.ok((await mutate({action:'bid',currency:'PHP',amount:100,bidder:seller.id})).ok)
 await as(2)
 assert.equal((await feed()).detail.messages.length,0)
 assert.equal((await feed()).detail.lot.leader,buyer.id)
 assert.ok(!JSON.stringify(await feed()).includes('@example.invalid'))
 await as(0)
 assert.equal(unseal((await feed()).detail.messages[0].body,id,buyer.id,seller.id,buyer.pub,seller.secret),'Can I collect it?')
 const register=pub=>q('public.bidly_device($1)',[pub])
 const senderDevice=newPair(),recipientDevice=newPair()
 assert.equal((await register('bogus')).status,400)
 await assert.rejects(q('(select count(*) from bidly.chat_devices)'),/permission denied/)
 assert.equal((await register(senderDevice.pub)).me,seller.id)
 await as(1)
 assert.equal((await register(recipientDevice.pub)).me,buyer.id)
 await as(0)
 const current=(await feed()).detail
 assert.equal(current.legacy,false)
 assert.deepEqual(current.devices[buyer.id],[recipientDevice.pub])
 const packet=from=>sendBox('Yes, at noon.',id,seller.id,buyer.id,from,current.devices[buyer.id])
 assert.equal((await mutate({action:'message',peer:buyer.id,body:packet(newPair())})).status,400)
 const value=packet(senderDevice)
 assert.ok((await mutate({action:'message',peer:buyer.id,body:value})).ok)
 assert.equal(readBox((await feed()).detail.messages[1].body,id,seller.id,buyer.id,senderDevice),'Yes, at noon.')
 await as(1)
 const history=(await feed()).detail.messages
 assert.equal(history[0].body,body)
 assert.equal(readBox(history[1].body,id,seller.id,buyer.id,recipientDevice),'Yes, at noon.')
 await as(2)
 assert.equal((await feed()).detail.devices[buyer.id],undefined)
 assert.equal((await feed()).detail.messages.length,0)
 await as(null)
 await assert.rejects(register(senderDevice.pub),/permission denied/)
 assert.equal((await pass(code)).role,'guest')
 assert.equal((await pass(code)).item.area,undefined)
 await assert.rejects(q('(select count(*) from bidly.lot_areas)'),/permission denied/)
 await assert.rejects(q('(select count(*) from bidly.handles)'),/permission denied/)
 assert.equal(await resolve('member1'),null)
 const sealed=await resolve(ticket('member1'))
 assert.ok(!sealed.includes('verified'))
 assert.deepEqual(openLogin('member1',sealed),{uid:users[1],email:'verified@example.invalid'})
 assert.equal(openLogin('member0',sealed),null)
 assert.equal(await resolve(ticket('missing_user')),null)
 assert.equal((await pass(code)).item.description,undefined)
 assert.equal(await pass(id),null)
 assert.equal(await photo(null,id+'-0.jpg'),null)
 assert.equal((await photo(code)).replaceAll('\n',''),image.toString('base64'))
 await db.exec('reset role;set role bidly_runtime')
 await assert.rejects(q("bidly.bidly_auth('{}')"),/permission denied/)
})

test('Usernames normalize consistently and bind encrypted records to one verified owner',()=>{
 process.env.BIDLY_GATE_KEY=randomBytes(40).toString('hex')
 assert.equal(normalizeHandle('  ALiCe_123 '),'alice_123')
 for(const bad of [null,'ab','a b','a@b.c','foo/bar','a'.repeat(31),{},'abc!'])assert.equal(normalizeHandle(bad),null)
 const uid=randomUUID(),email='first@example.invalid'
 const box=protectLogin('alice',uid,email)
 assert.equal(openLogin('alice',box).uid,uid)
 assert.equal(openLogin('other',box),null)
 assert.equal(openLogin('alice',box.slice(0,50)+'AAAA'+box.slice(54)),null)
 assert.notEqual(protectLogin('alice',uid,email),box)
})

test('Manual account connections stay on the selected provider',async()=>{
 const {safeProviderURL,isPlatform}=await import('../app/social.ts')
 assert.equal(isPlatform('twitter'),false)
 assert.equal(isPlatform('x'),false)
 assert.equal(isPlatform('facebook'),true)
 assert.ok(safeProviderURL('facebook','https://www.facebook.com/dialog/oauth'))
 assert.ok(safeProviderURL('facebook','https://facebook.com/dialog/oauth'))
 assert.ok(!safeProviderURL('facebook','https://www.facebook.com.example.invalid/dialog/oauth'))
 assert.ok(!safeProviderURL('x','https://x.com/i/oauth2/authorize'))
 for(const url of ['https://github.com.example.invalid/','https://google.com/','http://github.com/','https://ignored@github.com/','https://github.com:3001/','/login',null])assert.equal(safeProviderURL('github',url),false)
})

test('Misconfigured social sign-in is caught before the user leaves Bidly',async()=>{
 const {configurationIssue,googleConfiguration}=await import('../app/oauth-check.ts')
 const base='https://project.example.invalid'
 for(const [name,host,id] of [['facebook','www.facebook.com','123456789012345'],['github','github.com','local-test-client'],['google','accounts.google.com','local.apps.googleusercontent.com']]){
  const destination=new URL('https://'+host+'/authorize')
  destination.search=new URLSearchParams({client_id:id,redirect_uri:base+'/auth/v1/callback',state:'private'})
  assert.equal(configurationIssue(name,destination.href,base),null)
  if(name==='google'){
   let checked=''
   const check=async url=>{checked=url.href;return new Response(null,{status:302,headers:{location:'/signin/oauth/error?authError='+Buffer.from('redirect_uri_mismatch').toString('base64url')}})}
   assert.equal(await googleConfiguration(destination.href,check),'redirect')
   assert.ok(!checked.includes('private')&&!checked.includes('state'))
   assert.equal(await googleConfiguration(destination.href,async()=>{throw Error()}),null)
  }
  destination.searchParams.set('client_id','wrong')
  assert.equal(configurationIssue(name,destination.href,base),'configuration')
 }
})
