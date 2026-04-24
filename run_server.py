import http.server
import socketserver

PORT = 8080
ADDRESS = "0.0.0.0"

class MyHandler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store, no-cache, must-revalidate')
        super().end_headers()

socketserver.TCPServer.allow_reuse_address = True
with socketserver.TCPServer((ADDRESS, PORT), MyHandler) as httpd:
    print(f"Serving at http://{ADDRESS}:{PORT}")
    httpd.serve_forever()
