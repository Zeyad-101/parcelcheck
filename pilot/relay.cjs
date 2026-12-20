const net=require('node:net')
for(const [port,host] of [[5678,'n8n'],[8080,'adapter']]){
 net.createServer(client=>{
  const upstream=net.connect(port,host)
  client.on('error',()=>upstream.destroy())
  upstream.on('error',()=>client.destroy())
  client.pipe(upstream).pipe(client)
 }).listen(port,'0.0.0.0')
}