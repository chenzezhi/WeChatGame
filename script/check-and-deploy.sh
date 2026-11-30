#!/usr/bin/env bash
#
# check-and-deploy.sh —— 先做契约检查，通过了才推送部署
#
# 用法：
#   bash script/check-and-deploy.sh
#
# 检查结果会写到 script/检查日志.txt，同时打印在屏幕上。
# 检查不通过就停下，不推代码。
#
set -u

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
LOG="$SCRIPT_DIR/检查日志.txt"

cd "$PROJECT_DIR" || { echo "[错误] 无法进入项目目录：$PROJECT_DIR" >&2; exit 1; }

# 检查器是 node 脚本，没有 node 就没法继续
command -v node >/dev/null 2>&1 || {
  echo "[错误] 未安装 node。Termux 请执行： pkg install nodejs" >&2
  exit 1
}

echo "================================================================"
echo "[1/2] 契约检查"
echo "================================================================"

# 结果同时进文件和控制台；先存文件再 cat，避免管道吃掉退出码
node "$SCRIPT_DIR/check.js" > "$LOG" 2>&1
RC=$?
cat "$LOG"

if [ "$RC" -ne 0 ]; then
  echo ""
  echo "❌ 检查未通过，已停止部署。（日志：$LOG）"
  exit 1
fi

echo ""
echo "================================================================"
echo "[2/2] 推送并部署"
echo "================================================================"

bash "$SCRIPT_DIR/deploy-and-get.sh" "$@"
