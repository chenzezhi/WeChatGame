#!/usr/bin/env bash
#
# check-and-deploy.sh —— 过门禁，然后部署
#
# 门禁在 gate.sh 里（检查器 + 模拟运行），日志由 gate.sh 自己写：
#   script/检查日志.txt
#   script/模拟运行日志.txt
# 这里只负责"过没过"和"过后做什么"。
#
set -u

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"

cd "$PROJECT_DIR" || { echo "[错误] 无法进入项目目录：$PROJECT_DIR" >&2; exit 1; }

bash "$SCRIPT_DIR/gate.sh"
RC=$?

if [ "$RC" -ne 0 ]; then
  echo ""
  echo "❌ 门禁没过，已停止部署。"
  exit 1
fi

echo ""
echo "=================================================================="
echo " 推送并部署"
echo "=================================================================="
bash "$SCRIPT_DIR/deploy-and-get.sh" "$@"
