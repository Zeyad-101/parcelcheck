import assert from 'node:assert/strict'
import {readFileSync,existsSync,readdirSync} from 'node:fs'
import {resolve,dirname} from 'node:path'

const read=path=>readFileSync(path,'utf8').replaceAll('\r\n','\n')
for(const [root,exportFile] of [['','workflow.json'],['pilot/','pilot/workflow.json']]){
  const graph=JSON.parse(read(exportFile))
  const byName=new Map(graph.nodes.map(node=>[node.name,node]))
  assert.equal(byName.size,graph.nodes.length)
  assert.equal(graph.active,false)
  for(const [source,outputs] of Object.entries(graph.connections)){
    assert.ok(byName.has(source),source)
    for(const edge of outputs.main.flat())assert.ok(byName.has(edge.node),edge.node)
  }
  for(const node of graph.nodes){
    assert.ok(!node.credentials,'Never ship credential bindings')
    if(node.type.endsWith('.httpRequest')){
      assert.match(node.parameters.url,/^http:\/\/(adapter:8081|ai:8090)\//)
    }
  }
  if(root)assert.equal(byName.get('Validate intent').parameters.jsCode,read(root+'intent.js'))
}
const demo=read('demo.html')
assert.ok(demo.includes(read('pilot/rules.js').trim()))
assert.ok(!demo.includes('/* ORDER_RULES */'))
for(const page of ['demo.html','index.html','dist/demo/index.html','dist/report.html']){
  const html=read(page)
  assert.doesNotMatch(html,/\b(?:fetch|XMLHttpRequest|WebSocket|sendBeacon)\s*\(/)
  for(const [,path] of html.matchAll(/(?:href|src)="([^"]+)"/g)){
    assert.ok(!path.includes('://')&&existsSync(resolve(dirname(page),path)),path)
  }
}
assert.deepEqual(readdirSync('dist').sort(),['ParcelCheck.webm','demo','index.html','portfolio','report.html'])
assert.ok(readFileSync('dist/ParcelCheck.webm').equals(readFileSync('pilot/ParcelCheck.webm')))
assert.equal(read('dist/report.html'),read('index.html').replace('href="demo.html"','href="demo/"'))
assert.deepEqual(readdirSync('dist/demo'),['index.html'])
assert.equal(read('dist/index.html'),read('portfolio/entry/index.html'))
assert.equal(read('dist/portfolio/index.html'),read('portfolio/redirect.html'))
const entry='dist/portfolio'
const assets=['address-hold.png','cover.png','index.html','parcelcheck.png','review-queue.png','size-change.png']
assert.deepEqual(readdirSync(entry).sort(),assets)
for(const path of assets.filter(x=>x!=='index.html'))assert.ok(readFileSync(entry+'/'+path).equals(readFileSync('portfolio/entry/'+path)))
const html=read('dist/index.html')
assert.ok(!html.includes('%%'))
const preview=readFileSync('dist/portfolio/parcelcheck.png')
assert.ok(preview.length<600000)
assert.deepEqual([preview.readUInt32BE(16),preview.readUInt32BE(20)],[1200,627])
for(const [key,value] of Object.entries({
  image:'https://zeyad-101.github.io/parcelcheck/portfolio/parcelcheck.png',
  'image:width':1200,'image:height':627,'image:type':'image/png'
})){
  assert.ok(html.slice(0,4096).includes(`property="og:${key}" content="${value}"`),key)
}
for(const [,path] of html.matchAll(/(?:href|src)="([^"]+)"/g)){
  if(path!=='https://zeyad-101.github.io/parcelcheck/')assert.ok(existsSync(resolve('dist',path)),path)
}
for(const doc of ['README.md','pilot/README.md','portfolio/CASE-STUDY.md']){
  for(const [,path] of read(doc).matchAll(/\]\(([^)#]+)(?:#[^)]*)?\)/g)){
    if(!path.startsWith('http'))assert.ok(existsSync(resolve(dirname(doc),path)),doc+' references '+path)
  }
}
console.log('Workflow structure, static files and documentation links passed')
