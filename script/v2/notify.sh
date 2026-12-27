#!/usr/bin/env bash
#
# notify.sh —— 发一条系统通知（走 rish，也就是无线调试给的那份 shell 权限）
#
# 用法：
#   bash script/v2/notify.sh "内容"
#   bash script/v2/notify.sh "内容" "标题"
#
# 找不到 rish 就只打印、不阻断流程：通知是锦上添花，不能弄坏构建。
#
set -u

TEXT="${1:-}"
TITLE="${2:-自动化构建}"

if ! command -v rish >/dev/null 2>&1; then
  echo "[通知] 没有 rish，跳过：$TEXT"
  exit 0
fi

rish << EOF
cmd notification post -S bigtext -t "$TITLE" "tag_build" "$TEXT"
exit
EOF
