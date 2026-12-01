#!/usr/bin/env bash
#
# gate.sh —— 上线前要过的两件事
#
#   检查器    静态查：字段、引用、导出、层号
#   模拟运行  在 node 里用假 wx 把游戏跑一遍
#
# 两块各自写自己的日志，方便直接看：
#   script/检查日志.txt
#   script/模拟运行日志.txt
#
# 加一件事 = 这里加一段。它只管"跑谁、过没过"，不管那件事内部怎么写。
#
set -u

HERE="$(cd "$(dirname "$0")" && pwd)"
PROJECT_DIR="$(cd "$HERE/.." && pwd)"

CHECK_LOG="$HERE/检查日志.txt"
LOCAL_LOG="$HERE/模拟运行日志.txt"

cd "$PROJECT_DIR" || exit 1

command -v node >/dev/null 2>&1 || {
  echo "[错误] 未安装 node。Termux 请执行： pkg install nodejs" >&2
  exit 1
}

# ================================================================ 检查器
echo "=================================================================="
echo " 检查器：静态查字段、引用、导出、层号"
echo "=================================================================="

node "$HERE/check.js" 2>&1 | tee "$CHECK_LOG"
RC=${PIPESTATUS[0]}

if [ "$RC" -ne 0 ]; then
  echo ""
  echo "❌ 检查器没过（日志：$CHECK_LOG）"
  exit 1
fi

# ================================================================ 模拟运行
echo ""
echo "=================================================================="
echo " 模拟运行：假 wx，真代码"
echo "=================================================================="

node "$HERE/run-local.js" 2>&1 | tee "$LOCAL_LOG"
RC=${PIPESTATUS[0]}

if [ "$RC" -ne 0 ]; then
  echo ""
  echo "❌ 模拟运行没过（日志：$LOCAL_LOG）"
  exit 1
fi

echo ""
echo "✅ 检查器和模拟运行都通过"
