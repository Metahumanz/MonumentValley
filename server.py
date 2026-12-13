#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Monument Valley - 一键启动与心跳监听自动退出服务器
"""

import sys
sys.dont_write_bytecode = True
import os
import time
import socket
import socketserver
import http.server
import threading
import webbrowser
import argparse

# 全局状态跟踪
SERVER_STATE = {
    'has_connected': False,
    'loading_page': False,
    'last_heartbeat': 0.0,
    'shutdown_pending': False,
    'shutdown_time': 0.0,
    'start_time': time.time(),
    'running': True
}

HEARTBEAT_TIMEOUT = 120.0   # 建立连接后无心跳的最大超时（秒，兼容浏览器后台标签页节流）
SHUTDOWN_GRACE = 8.0        # 收到关闭信标后的防误触/刷新缓冲期（秒）
INITIAL_GRACE = 600.0       # 启动后等待首次连接的宽限期（秒）

class HeartbeatHTTPRequestHandler(http.server.SimpleHTTPRequestHandler):
    """
    具备心跳检测、防缓存与自动退出通知的并发 HTTP 处理器
    """
    timeout = 10

    def log_message(self, format, *args):
        # 仅在非心跳请求或调试时输出日志，保持控制台整洁
        if '/heartbeat' not in self.path:
            sys.stdout.write(f"[{time.strftime('%H:%M:%S')}] {args[0]} {args[1]}\n")
            sys.stdout.flush()

    def end_headers(self):
        # 禁用静态资源缓存，确保 ES Modules 与样式始终加载最新版本
        self.send_header('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0')
        self.send_header('Pragma', 'no-cache')
        self.send_header('Expires', '0')
        super().end_headers()

    def do_GET(self):
        # Chromium can send the old page's beacon AFTER the new document GET.
        # Keep serving scripts until the replacement page's first heartbeat.
        if self.path.split('?', 1)[0] in ('/', '/index.html'):
            SERVER_STATE['loading_page'] = True
        SERVER_STATE['has_connected'] = True
        SERVER_STATE['last_heartbeat'] = time.time()
        SERVER_STATE['shutdown_pending'] = False
        if self.path == '/favicon.ico':
            self.send_response(204)
            self.send_header('Content-Length', '0')
            self.end_headers()
            return
        if self.path.startswith('/heartbeat') or self.path.startswith('/api/heartbeat'):
            self._handle_heartbeat()
            return
        elif self.path.startswith('/shutdown') or self.path.startswith('/api/shutdown'):
            self._handle_shutdown()
            return
        super().do_GET()

    def do_POST(self):
        if self.path.startswith('/heartbeat') or self.path.startswith('/api/heartbeat'):
            self._handle_heartbeat()
            return
        elif self.path.startswith('/shutdown') or self.path.startswith('/api/shutdown'):
            self._handle_shutdown()
            return
        super().do_POST()

    def _handle_heartbeat(self):
        SERVER_STATE['loading_page'] = False
        SERVER_STATE['has_connected'] = True
        SERVER_STATE['last_heartbeat'] = time.time()
        SERVER_STATE['shutdown_pending'] = False  # 如果页面只是刷新，重置关闭倒计时
        body = b'{"status":"ok","heartbeat":true}'
        self.send_response(200)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def _handle_shutdown(self):
        if SERVER_STATE['loading_page']:
            body = b'{"status":"loading"}'
        else:
            SERVER_STATE['shutdown_time'] = time.time()
            SERVER_STATE['shutdown_pending'] = True
            body = b'{"status":"pending_shutdown"}'
        self.send_response(200)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)


class ReusableTCPServer(socketserver.ThreadingTCPServer):
    allow_reuse_address = True
    daemon_threads = True
    request_queue_size = 128


def monitor_heartbeat(server):
    """
    后台线程：持续监测客户端心跳状态
    """
    while SERVER_STATE['running']:
        time.sleep(0.5)
        now = time.time()

        # 1. 收到浏览器窗口关闭信号 (pagehide beacon)
        if SERVER_STATE['shutdown_pending']:
            if now - SERVER_STATE['shutdown_time'] >= SHUTDOWN_GRACE:
                print("\n🔔 [心跳监控] 检测到浏览器标签页已关闭（收到断开信号），正在自动停止服务...")
                SERVER_STATE['running'] = False
                break

        # 2. 正常连接后，心跳超时（如直接强制杀死浏览器进程）
        if SERVER_STATE['has_connected'] and not SERVER_STATE['shutdown_pending']:
            if now - SERVER_STATE['last_heartbeat'] > HEARTBEAT_TIMEOUT:
                print(f"\n🔔 [心跳监控] 心跳超时（超过 {int(HEARTBEAT_TIMEOUT)} 秒未收到信号，客户端已离开），正在自动停止服务...")
                SERVER_STATE['running'] = False
                break

        # 3. 初始宽限期（若启动后用户未在规定时间内打开浏览器）
        if not SERVER_STATE['has_connected']:
            if now - SERVER_STATE['start_time'] > INITIAL_GRACE:
                print(f"\n⌛ [心跳监控] 启动超过 {int(INITIAL_GRACE)} 秒未检测到客户端连接，自动退出以释放资源...")
                SERVER_STATE['running'] = False
                break

    # 触发服务器终止
    try:
        server.shutdown()
    except Exception:
        pass


def find_available_port(start_port=8080, max_attempts=10):
    for offset in range(max_attempts):
        port = start_port + offset
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
            try:
                s.bind(('127.0.0.1', port))
                return port
            except OSError:
                continue
    return start_port


def main():
    parser = argparse.ArgumentParser(description="Monument Valley Local Server with Heartbeat Shutdown")
    parser.add_argument('--port', type=int, default=8080, help='服务监听端口 (默认: 8080)')
    parser.add_argument('--no-browser', action='store_true', help='不自动打开浏览器')
    args = parser.parse_args()

    # 切换至当前工程目录
    project_dir = os.path.dirname(os.path.abspath(__file__))
    os.chdir(project_dir)

    target_port = find_available_port(args.port)
    server_url = f"http://localhost:{target_port}"

    print("=" * 60)
    print(" 🏛️  纪念碑谷 · Monument Valley (Three.js)")
    print("=" * 60)
    print(f" 🚀 本地服务正在运行: \033[36m{server_url}\033[0m")
    print(" 💓 智能心跳监测已就绪: 当关闭浏览器窗口时，服务将自动安全退出")
    print(" ⌨️  随时可按 Ctrl+C 手动终止")
    print("=" * 60)

    try:
        server = ReusableTCPServer(('127.0.0.1', target_port), HeartbeatHTTPRequestHandler)
    except Exception as e:
        print(f"❌ 绑定端口 {target_port} 失败: {e}")
        sys.exit(1)

    # 启动后台心跳监测守护线程
    monitor_thread = threading.Thread(target=monitor_heartbeat, args=(server,), daemon=True)
    monitor_thread.start()

    # 自动打开默认浏览器（macOS 原生调用 open 命令）
    if not args.no_browser:
        def open_browser():
            time.sleep(0.3)
            if sys.platform == 'darwin':
                import subprocess
                try:
                    subprocess.Popen(['open', server_url])
                    return
                except Exception:
                    pass
            webbrowser.open(server_url)
        threading.Thread(target=open_browser, daemon=True).start()

    # 开始监听 HTTP 请求
    try:
        server.serve_forever()
    except (KeyboardInterrupt, SystemExit):
        print("\n👋 收到退出指令，正在关闭服务器...")
    finally:
        SERVER_STATE['running'] = False
        server.server_close()
        print("✅ 服务器已安全退出并释放端口。再见！")


if __name__ == '__main__':
    main()
