"""Imita o Cloudflare: /index.html -> 307 / ; /x.html -> 307 /x ; /x serve x.html."""
import http.server,os,sys
os.chdir(sys.argv[1])
class H(http.server.SimpleHTTPRequestHandler):
    def do_GET(s):
        p,_,q=s.path.partition('?'); q='?'+q if q else ''
        if p.endswith('.html'):
            d=p[:-5]; d=d[:-5] if d.endswith('/index') else d
            s.send_response(307); s.send_header('Location',d+q); s.send_header('Content-Length','0'); s.end_headers(); return
        if p!='/' and not os.path.exists('.'+p) and os.path.exists('.'+p+'.html'): s.path=p+'.html'
        super().do_GET()
    def log_message(s,*a): pass
http.server.ThreadingHTTPServer(('',int(sys.argv[2])),H).serve_forever()
