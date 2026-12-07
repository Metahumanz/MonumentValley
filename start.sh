#!/usr/bin/env bash
# ==============================================================================
# 纪念碑谷 · Monument Valley (Three.js) - 一键启动脚本
# ==============================================================================

set -e

# 定位脚本所在目录
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

echo "--------------------------------------------------------"
echo " 正在启动《纪念碑谷》本地服务..."
echo " 浏览器将自动打开，关闭网页后服务会自动退出。"
echo "--------------------------------------------------------"

# 优先调用 python3 启动心跳监听服务器
if command -v python3 >/dev/null 2>&1; then
    exec python3 -B server.py "$@"
elif command -v python >/dev/null 2>&1; then
    exec python -B server.py "$@"
elif command -v node >/dev/null 2>&1; then
    echo "未找到 python3，尝试通过 npx 启动静态服务..."
    npx serve . -p 8080
else
    echo "❌ 错误: 未检测到 Python3 或 Node 环境，请先安装 Python 3。"
    exit 1
fi
