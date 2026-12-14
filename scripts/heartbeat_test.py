"""Reproduce a late shutdown beacon during a local browser reload."""
import http.client
import pathlib
import sys
import threading
import unittest

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1]))
from server import HeartbeatHTTPRequestHandler, ReusableTCPServer, SERVER_STATE


class HeartbeatTest(unittest.TestCase):
    def test_late_beacon(self):
        with ReusableTCPServer(('127.0.0.1', 0), HeartbeatHTTPRequestHandler) as server:
            thread = threading.Thread(target=server.serve_forever, daemon=True)
            thread.start()
            try:
                def request(path, method='POST'):
                    client = http.client.HTTPConnection(*server.server_address, timeout=5)
                    try:
                        client.request(method, path)
                        response = client.getresponse()
                        self.assertEqual(response.status, 200)
                        response.read()
                    finally:
                        client.close()

                request('/heartbeat')
                request('/?reload=1', 'GET')
                request('/shutdown')
                self.assertFalse(SERVER_STATE['shutdown_pending'])
                request('/src/main.js', 'GET')
                request('/heartbeat')
                request('/shutdown')
                self.assertTrue(SERVER_STATE['shutdown_pending'])
                request('/heartbeat')
                self.assertFalse(SERVER_STATE['shutdown_pending'])
            finally:
                server.shutdown()
                thread.join()


if __name__ == '__main__':
    unittest.main()
