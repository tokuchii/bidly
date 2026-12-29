import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import ts from 'typescript'
import {translator,languages,isLanguage,preferredLanguage,catalog} from '../app/translations.ts'
import {categories,conditions,deliveries,durations} from '../app/models.ts'

test('All localizations preserve interpolation variables, pesos and quantities',()=>{
 // Normalize German grouping and decimal marks before comparing numeric limits.
 const tokens=s=>(s.match(/\{\d+\}|₱?[0-9][0-9.,]*/g)||[]).map(x=>x.replace(/[.,]$/,'')).sort()
 assert.deepEqual(Object.keys(languages),['en','fil','de','es','fr','ja','zh'])
 for(const [english,translations] of Object.entries(catalog)){
   assert.equal(translations.length,6)
   for(const [i,value] of translations.entries()){
     assert.ok(value.trim(),english)
     const lang=Object.keys(languages)[i+1]
     const expected=lang==='de'?english.replace(/(\d)([,.])(?=\d)/g,(_,n,mark)=>n+(mark===','?'.':',')):english
     assert.deepEqual(tokens(value),tokens(expected),english)
   }
 }
 for(const key of [...categories,...conditions,...deliveries,...durations.map(d=>d[1])])assert.ok(catalog[key],key)
 assert.equal(isLanguage('fil'),true)
 assert.equal(isLanguage('__proto__'),false)
 assert.equal(isLanguage(null),false)
})
test('Translations cover the text authored in each component and server errors',()=>{
 const missing=new Set()
 const check=key=>{if(!Object.hasOwn(catalog,key))missing.add(key)}
 const files=[...readdirSync('app').filter(file=>file.endsWith('.tsx')),'market.ts','api/market/route.ts']
 for(const file of files){
   const source=readFileSync('app/'+file,'utf8')
   const tree=ts.createSourceFile(file,source,ts.ScriptTarget.Latest,true)
   function visit(node){
     if(ts.isJsxText(node)&&/[a-zA-Z]/.test(node.text)&&!['Bidly','Frankfurter ↗'].includes(node.text.trim()))missing.add(node.text.trim())
     if(ts.isStringLiteral(node)&&/^[A-Z]/.test(node.text)&&!['POST','GET','Content-Type','X-Bidly','Google','GitHub','InvalidStateError','PHP · ','PHP','USD','EUR','GBP','Escape','Tab','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Enter','EN','AbortError','AM','PM','PHT','DB','BUCKET','Asia/Manila','Bidly — ','Bidly — Live Auctions','Cache-Control','Auction operation failed','Unexpected error','Bidly','Title','Auction ID'].includes(node.text)){
       const k=node.text
       if(!/^(?:M[0-9]|CAST[(]|DELETE FROM )/.test(k)&&!/^(?:Ene|Peb|Mar|Abr|May|Hun|Hul|Ago|Sep|Okt|Nob|Dis)$/.test(k)&&!k.includes('SELECT ')&&!k.startsWith('INSERT ')&&!k.startsWith('UPDATE '))check(k)
     }
     if(ts.isCallExpression(node)&&node.expression.getText(tree)==='t'&&node.arguments[0]&&ts.isStringLiteral(node.arguments[0]))check(node.arguments[0].text)
     ts.forEachChild(node,visit)
   }
   visit(tree)
 }
 assert.deepEqual([...missing],[])
})
test('Dynamic validation messages are translated while names and currency stay unchanged',()=>{
 assert.equal(translator('fil')('Title must be 3–80 characters.'),'Ang haba ng “Pamagat” ay dapat 3–80 titik o tanda.')
 assert.equal(translator('de')('New bid of {0}','₱1.099'),'Neues Gebot über ₱1.099')
 assert.equal(translator('de')('Title must be 3–80 characters.'),'Das Feld „Titel“ muss 3–80 Zeichen enthalten.')
 assert.equal(translator('fil')('Watch {0}','New {0} $&'),'Subaybayan ang New {0} $&')
 assert.equal(translator('en')('Sell'),'Sell')
})

test('Supported preferences take priority and retired choices fall back to the browser or English',()=>{
 assert.equal(languages.de,'Deutsch')
 assert.equal(isLanguage('ceb'),false)
 assert.equal(preferredLanguage('de','es-ES'),'de')
 assert.equal(preferredLanguage('ceb','de-AT'),'de')
 assert.equal(preferredLanguage('ceb','tl-PH'),'fil')
 assert.equal(preferredLanguage('ceb','ceb-PH'),'en')
 assert.equal(preferredLanguage(null,'de-DE'),'de')
 assert.equal(preferredLanguage('fil','de-DE'),'fil')
})
