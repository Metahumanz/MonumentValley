#!/usr/bin/env bash
# ==============================================================================
# 纪念碑谷 · Monument Valley (Three.js) - macOS Finder 双击启动器
# ==============================================================================

# 定位脚本所在目录
DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$DIR"

# 设置 macOS Terminal 终端窗口标题
echo -ne "\033]0;纪念碑谷 · Monument Valley (Three.js)\007"

# 执行一键启动
exec ./start.sh "$@"
