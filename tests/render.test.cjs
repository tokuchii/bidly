// Server-render the real UI with all supported locale contexts. No DOM or network.
const test=require('node:test')
const assert=require('node:assert/strict')
const ts=require('typescript')
const fs=require('node:fs')
const React=require('react')
const {renderToStaticMarkup}=require('react-dom/server')
function compile(module,filename){
 const result=ts.transpileModule(fs.readFileSync(filename,'utf8'),{fileName:filename,compilerOptions:{
  jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,esModuleInterop:true
 }})
 module._compile(result.outputText,filename)
}
require.extensions['.tsx']=compile
require.extensions['.ts']=compile
const {LanguageProvider}=require('../app/language.tsx')
const {translator,languages}=require('../app/translations.ts')
const Marketplace=require('../app/Marketplace.tsx').default
const ChatBubble=require('../app/ChatBubble.tsx').default
const Sell=require('../app/Sell.tsx').default
const Guide=require('../app/Guide.tsx').default
const LotDetail=require('../app/Detail.tsx').default
const lot={currency:'PHP',shippingTerms:'',id:'sample',title:'New',description:'Watch',category:'Electronics',condition:'New',location:'Good',delivery:'Shipping only',seller:3,leader:2,opening:100,step:25,top:450,count:2,ends:100000,photos:['sample.jpg']}
const data={lot,contacts:[{id:3,pub:'placeholder',blocked:false}],bids:[{bidder:2,amount:450,placed:1000}],messages:[{id:1,recipient:2,sender:3,sent:100001,body:'Watchlist'}]}
for(const initial of Object.keys(languages)){
 test('Rendering '+initial+' preserves option values, member content and bid amounts',()=>{
  const render=(type,props={})=>renderToStaticMarkup(React.createElement(LanguageProvider,{initial},React.createElement(type,props)))
  const t=translator(initial)
  const home=render(Marketplace,{initialId:'',signIn:'/signin'})
  for(const label of [t('Going once.'),t('Search auctions'),t('Electronics'),t('Language and currency'),...Object.values(languages)])assert.ok(home.includes(label),label)
  assert.equal(home.match(/class="tile"/g).length,6)
  const sell=render(Sell,{category:'Electronics'})
  assert.ok(sell.includes('value="Electronics" selected="">'+t('Electronics')+'</option>'))
  assert.ok(sell.includes(t('Starting price ({0})','PHP')))
  assert.ok(render(Guide,{hasLots:true}).includes(t('If you win')))
  const details=render(LotDetail,{data,me:4,now:50000,serverTime:50000})
  assert.ok(details.includes(t('Review bid')))
  assert.ok(details.includes(t('Minimum {0} · Raise by at least {1}','₱475','₱25')))
  assert.ok(details.includes('<h2>New</h2>'))
  assert.ok(details.includes('<p class="longtext">Watch</p>'))
  const closed=render(LotDetail,{data,me:2,now:110000,serverTime:110000})
  assert.ok(closed.includes(t('Private chat')))
  assert.ok(closed.includes(t('Handover'))&&!closed.includes('<span>Watchlist</span>'))
  assert.ok(!home.includes('inbox-row')&&details.includes(t('Ask seller')))
  const props={me:2,lots:[lot],now:50000,serverTime:50000,inbox:[{peer:3,lot:lot.id,sent:4000,unread:2}]}
  const bubble=render(ChatBubble,props)
  assert.ok(bubble.includes('bubble-launch')&&bubble.includes(t('Inbox'))&&bubble.includes(t('{0} unread',2)))
  const list=render(ChatBubble,{...props,opened:true})
  assert.ok(list.includes('bubble-row')&&list.includes('New')&&list.includes(t('Minimize chat')))
  const conversation=render(ChatBubble,{...props,opened:true,thread:{lot:lot.id,peer:3},data})
  assert.ok(conversation.includes(t('Loading'))&&!conversation.includes('unlock=')&&conversation.includes(t('View auction')))
  assert.ok(!conversation.includes('class="bid-form"')&&!conversation.includes('Watchlist'))
  assert.equal(render(ChatBubble,{...props,opened:true,hidden:true}),'')
  assert.ok(!render(LotDetail,{data,me:4,now:110000,serverTime:110000}).includes('<span>Watchlist</span>'))
 })
}
test('Multiple photos and original foreign prices survive server rendering',()=>{
 const foreign={...lot,photos:['one.jpg','two.jpg'],currency:'EUR',delivery:'International shipping',shippingTerms:'Spain and Portugal only'}
 const body=renderToStaticMarkup(React.createElement(LanguageProvider,{initial:'es'},
   React.createElement(LotDetail,{data:{...data,lot:foreign},me:4,now:50000,serverTime:50000})))
 assert.ok(body.includes('Foto anterior')&&body.includes('Foto siguiente'))
 assert.ok(body.includes('Spain and Portugal only'))
 assert.ok(body.includes('EUR 450')&&!body.includes('₱450'))
 assert.ok(body.includes('Cambio no disponible'))
})

test('German shows localized prices, gallery controls and language options',()=>{
 const render=(type,props)=>renderToStaticMarkup(React.createElement(LanguageProvider,{initial:'de'},React.createElement(type,props)))
 const home=render(Marketplace,{initialId:'',signIn:'/signin'})
 assert.ok(home.includes('Sprache und Währung')&&home.includes('Deutsch'))
 assert.ok(!home.includes('Cebuano'))
 const item={...lot,currency:'EUR',photos:['one.jpg','two.jpg'],top:1250}
 const body=render(LotDetail,{data:{...data,lot:item},me:4,now:50000,serverTime:50000})
 assert.ok(body.includes('Vorheriges Foto')&&body.includes('Nächstes Foto'))
 assert.ok(body.includes('EUR 1.250')&&body.includes('EUR 1.275'))
 assert.ok(body.includes('Gebot prüfen'))
})

const {PhotoRail,Photos,QuickPhotos}=require('../app/Photos.tsx')
test('A single image has an accessible fullscreen preview with no unnecessary arrow controls',()=>{
 const urls=['one.jpg']
 const props={urls,title:'Camera',details:()=>{}}
 const card=renderToStaticMarkup(React.createElement(QuickPhotos,props))
 assert.match(card,/aria-label="Preview Camera"/)
 assert.match(card,/aria-haspopup="dialog"/)
 assert.match(card,/loading="lazy"/)
 assert.match(card,/lucide-maximize-2/)
 const detail=renderToStaticMarkup(React.createElement(Photos,props))
 assert.match(detail,/aria-label="Enlarge photo"/)
 assert.ok(!detail.includes('photo-rail')&&!detail.includes('Previous photo'))
})
test('Multi-image preview keeps controls outside the full image and selects exactly one thumbnail',()=>{
 const urls=['one.jpg','two.jpg','three.jpg','four.jpg']
 const gallery=renderToStaticMarkup(React.createElement(Photos,{urls,title:'Camera'}))
 assert.ok(gallery.indexOf('class="photo-rail"')>gallery.indexOf('class="pic-count"'))
 assert.match(gallery,/fetchPriority="high"/i)
 const rail=renderToStaticMarkup(React.createElement(PhotoRail,{urls,index:2,change:()=>{}}))
 assert.equal(rail.match(/class="photo-thumb"/g).length,4)
 assert.equal(rail.match(/class="photo-action"/g).length,2)
 assert.equal(rail.match(/aria-pressed="true"/g).length,1)
 assert.match(rail,/aria-label="Photo 3" aria-pressed="true"/)
 assert.equal(rail.match(/width="20" height="20"/g).length,2)
 assert.equal(rail.match(/fetchPriority="low"/gi).length,4)
})

const {PassScreen,LoginScreen}=require('../app/AuctionPass.tsx')
test('Shared ID cards offer a sign-in path in all languages without exposing the marketplace',()=>{
 const code='11ef0800-8910-4000-b922-28c805ecbcc4'
 const initial={item:{...lot,cancelled:null,id:'00000001-ffa0-42a2-8801-bb467151d129'},role:'guest',code,now:100}
 for(const language of Object.keys(languages)){
   const t=translator(language)
   const view=(component,props)=>renderToStaticMarkup(React.createElement(LanguageProvider,{initial:language},React.createElement(component,props)))
   const card=view(PassScreen,{initial})
   assert.ok(card.includes(t('Make a bid'))&&card.includes('href="/login?pass='+code+'"'))
   assert.ok(card.includes(t('Auction ID'))&&card.includes('00000001-FFA0')&&card.includes(initial.item.id))
   assert.ok(!card.includes('class="bar"')&&!card.includes('/api/market')&&!card.includes('class="bid-form"'))
   const login=view(LoginScreen,{data:initial,options:{email:true,google:true,github:true,facebook:true,x:true,signup:true}})
   assert.ok(login.includes(t('Sign in'))&&login.includes(t('Back to auction pass')))
   assert.ok(login.includes('type="password"')&&login.includes(t('Create an account')))
   for(const role of ['seller','leader'])assert.ok(!view(PassScreen,{initial:{...initial,role}}).includes(t('Make a bid')))
   const ended=view(PassScreen,{initial:{...initial,now:initial.item.ends}})
   assert.ok(ended.includes(t('Auction ended'))&&!ended.includes(t('Make a bid')))
   assert.ok(!view(PassScreen,{initial:null}).includes(t('Make a bid')))
 }
})
test('Login, signup, reset, provider availability and private chat setup render for every locale',()=>{
 for(const language of Object.keys(languages)){
  const t=translator(language)
  const options={email:true,google:true,github:true,facebook:true,x:true,signup:true}
  const view=(mode,flags=options)=>renderToStaticMarkup(React.createElement(LanguageProvider,{initial:language},React.createElement(LoginScreen,{mode,options:flags})))
  const login=view('signin')
  assert.ok(login.includes(t('Forgot password?'))&&login.includes(t('Create an account')))
  assert.ok(login.includes('type="text" id="identifier"')&&login.includes('autoComplete="current-password"')&&login.includes('autoComplete="username"'))
  assert.ok(!login.includes('type="email"')&&login.includes(t('Username or email')))
  for (const platform of ['Google','GitHub','Facebook']){
    assert.ok(login.includes(t('Continue with {0}',platform))&&login.includes('src="/'+platform.toLowerCase()+'.svg"'))
  }
  for(const mode of ['signin','register']){
   const page=view(mode)
   assert.equal(page.match(/width="19" height="19"/g)?.length,3)
   assert.ok(page.includes(t('Continue with {0}','Facebook')))
   assert.doesNotMatch(page,/src="\/x\.svg"/i)
  }
  assert.ok(view('signin',{...options,facebook:false}).includes(t('{0} not enabled yet.','Facebook')))
  for(const mode of ['setup','name','update']){
    assert.ok(view(mode).includes('action="/api/auth?logout=1"')&&view(mode).includes(t('Sign out')))
  }
  for(const mode of ['register','setup','name'])assert.ok(view(mode).includes('name="username"'))
  assert.ok(!view('name').includes('type="password"'))
  assert.ok(view('register').includes('type="email"')&&view('forgot').includes('type="email"'))
  assert.ok(view('signin',{...options,github:false}).includes(t('{0} not enabled yet.','GitHub')))
  assert.equal(view('register').match(/type="password"/g)?.length,2)
  assert.ok(view('forgot').includes(t('Send reset link'))&&!view('forgot').includes('type="password"'))
  for(const key of ['setup','name']){
    const form=view(key)
    assert.ok(form.includes(t('Choose a username'))&&!form.includes('type="email"')&&!form.includes('type="password"'))
    assert.equal((form.match(/<input /g)||[]).length,1)
  }
  assert.ok(view('update').includes(t('Save password')))
 }
})

const Connections=require('../app/Connections.tsx').default
test('Connected accounts shows only verified identities as connected in every language',()=>{
 for(const language of Object.keys(languages)){
  const t=translator(language)
  const options={email:true,google:true,github:true,facebook:true,x:true,signup:true}
  const page=renderToStaticMarkup(React.createElement(LanguageProvider,{initial:language},React.createElement(Connections,{username:'alice_01',email:'me@example.invalid',linked:['google'],options,failed:false})))
  assert.ok(page.includes(t('Connected accounts'))&&page.includes('@alice_01'))
  assert.ok(page.includes(t('Connected'))&&!page.includes(t('Connect {0}','Google')))
  for(const name of ['GitHub','Facebook'])assert.ok(page.includes(t('Connect {0}',name)))
  assert.ok(page.includes('href="/login?reset=1"'))
  assert.doesNotMatch(page,/src="\/x\.svg"/i)
  assert.ok(page.includes('action="/api/auth?logout=1"')&&page.includes(t('Sign out')))
 }
})
