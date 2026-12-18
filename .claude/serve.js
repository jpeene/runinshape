// Tiny static server for local preview only (127.0.0.1). Not part of the app.
const http=require('http'),fs=require('fs'),path=require('path');
const root=path.join(__dirname,'..');
http.createServer((q,r)=>{
  let p=decodeURIComponent(q.url.split('?')[0]); if(p==='/')p='/index.html';
  const f=path.join(root,p); if(!f.startsWith(root)){r.writeHead(403);return r.end();}
  fs.readFile(f,(e,d)=>{ if(e){r.writeHead(404);return r.end('not found');}
    r.writeHead(200,{'Content-Type':p.endsWith('.html')?'text/html; charset=utf-8':'text/plain'});r.end(d);});
}).listen(8780,'127.0.0.1');
