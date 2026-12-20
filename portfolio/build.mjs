import {readFileSync,writeFileSync,mkdirSync,copyFileSync} from 'node:fs'
const file=name=>new URL('../'+name,import.meta.url)
const read=name=>readFileSync(file(name),'utf8').replaceAll('\r\n','\n')
const workflow=JSON.parse(read('pilot/workflow.json'))
const rules=workflow.nodes.find(node=>node.name==='Apply order rules').parameters.jsCode.replaceAll('\r\n','\n')
if(rules.trim()!==read('pilot/rules.js').trim())throw Error('Rebuild pilot/workflow.json first')
const page=read('portfolio/template.html').replace('/* ORDER_RULES */',()=>rules)
writeFileSync(file('demo.html'),page)
mkdirSync(file('dist'),{recursive:true})
writeFileSync(file('dist/index.html'),page.replace('pilot/ParcelCheck.webm','ParcelCheck.webm').replace('href="index.html"','href="report.html"'))
copyFileSync(file('pilot/ParcelCheck.webm'),file('dist/ParcelCheck.webm'))
writeFileSync(file('dist/report.html'),read('index.html').replace('href="demo.html"','href="index.html"'))
mkdirSync(file('dist/portfolio'),{recursive:true})
for(const asset of ['index.html','size-change.png','address-hold.png','review-queue.png','cover.png']){
  copyFileSync(file('portfolio/entry/'+asset),file('dist/portfolio/'+asset))
}
