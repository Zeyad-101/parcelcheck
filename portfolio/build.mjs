import {readFileSync,writeFileSync,mkdirSync,copyFileSync} from 'node:fs'
const file=name=>new URL('../'+name,import.meta.url)
const read=name=>readFileSync(file(name),'utf8').replaceAll('\r\n','\n')
const workflow=JSON.parse(read('pilot/workflow.json'))
const rules=workflow.nodes.find(node=>node.name==='Apply order rules').parameters.jsCode.replaceAll('\r\n','\n')
if(rules.trim()!==read('pilot/rules.js').trim())throw Error('Rebuild pilot/workflow.json first')
const page=read('portfolio/template.html').replace('/* ORDER_RULES */',()=>rules)
writeFileSync(file('demo.html'),page)
mkdirSync(file('dist/demo'),{recursive:true})
mkdirSync(file('dist/portfolio'),{recursive:true})
copyFileSync(file('portfolio/entry/index.html'),file('dist/index.html'))
copyFileSync(file('pilot/ParcelCheck.webm'),file('dist/ParcelCheck.webm'))
const demo=page
  .replace('pilot/ParcelCheck.webm','../ParcelCheck.webm')
  .replace('href="index.html"','href="../report.html"')
  .replace('<div class="brand">','<a class="brand" href="../" aria-label="ParcelCheck portfolio">')
  .replace('ParcelCheck</div>', 'ParcelCheck</a>')
  .replace('<footer>', '<footer><a href="../" style="color:#164eaa;flex:none">Back to portfolio</a>')
writeFileSync(file('dist/demo/index.html'),demo)
writeFileSync(file('dist/report.html'),read('index.html').replace('href="demo.html"','href="demo/"'))
copyFileSync(file('portfolio/redirect.html'),file('dist/portfolio/index.html'))
for(const asset of ['size-change.png','address-hold.png','review-queue.png','cover.png','parcelcheck.png']){
  copyFileSync(file('portfolio/entry/'+asset),file('dist/portfolio/'+asset))
}
