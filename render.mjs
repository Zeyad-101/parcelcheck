import {readFileSync,writeFileSync} from 'node:fs'
const rows=JSON.parse(readFileSync('orders.json'))
const html=readFileSync('report.html','utf8')
writeFileSync('index.html',html.replace('__ORDERS__',()=>JSON.stringify(rows).replaceAll('<','\\u003c')))