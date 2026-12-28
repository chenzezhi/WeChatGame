#!/usr/bin/env bash
#
# autorun.sh —— 监听项目文件，变了就检查、检查过了就部署
#
# 用法：
#   bash script/autorun.sh          # 防抖 2 秒
#   bash script/autorun.sh 5        # 防抖 5 秒
#
# 每次触发都会：
#   1 打印这次改了哪些文件，并追加到 script/变化日志.txt
#      —— 这也是"改动到底有没有落盘"的证据
#   2 跑契约检查（script/check.js）
#   3 检查通过才调 deploy-and-get.sh
#
set -u

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
SCRIPTS_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
PROJECT_DIR="$(cd "$SCRIPTS_DIR/.." && pwd)"
RUN_SCRIPT="$SCRIPT_DIR/check-and-deploy.sh"
NOTIFY="$SCRIPT_DIR/notify.sh"
CHANGE_LOG="$SCRIPTS_DIR/变化日志.txt"
DELAY_SECONDS="${1:-5}"

cd "$PROJECT_DIR" || { echo "[错误] 无法进入项目目录：$PROJECT_DIR" >&2; exit 1; }

# 防抖秒数必须是正整数
case "$DELAY_SECONDS" in
  ''|*[!0-9]*) echo "[警告] 防抖秒数不是数字，改用 2 秒"; DELAY_SECONDS=2 ;;
esac

echo "================================================================"
echo " 监听目录 : $PROJECT_DIR"
echo " 防抖     : ${DELAY_SECONDS}s"
echo " 触发脚本 : check-and-deploy.sh"
echo " 变化日志 : $CHANGE_LOG"
echo " Ctrl+C 退出"
echo "================================================================"

# 快照：每个文件的 修改时间|大小|路径，按路径排序
# 日志文件自身必须排除，否则写完日志立刻又触发自己
snapshot() {
  find "$PROJECT_DIR" -type f \
    ! -path "*/.git/*" \
    ! -path "*/node_modules/*" \
    ! -name '变化日志.txt' \
    ! -name '检查日志.txt' \
    ! -name '模拟运行日志.txt' \
    -exec stat -c '%Y|%s|%n' {} + 2>/dev/null | sort -t'|' -k3
}

# 两份快照一比，列出变化的文件路径
changed_files() {
  diff <(printf '%s\n' "$1") <(printf '%s\n' "$2") \
    | awk -F'|' '/^[<>]/ { print $3 }' | sort -u
}

PREV="$(snapshot)"

while true; do
  sleep 1
  CUR="$(snapshot)"

  # 没变化就继续等
  [ "$CUR" = "$PREV" ] && continue

  echo ""
  echo "[$(date +'%H:%M:%S')] 检测到改动，等待稳态..."

  # 防抖：连续 DELAY_SECONDS 秒没有新改动才算保存完
  while true; do
    MARK="$(snapshot)"
    i=1
    while [ "$i" -le "$DELAY_SECONDS" ]; do
      sleep 1
      i=$((i + 1))
    done
    CUR="$(snapshot)"

    if [ "$CUR" != "$MARK" ]; then
      echo "[$(date +'%H:%M:%S')] 还在改，重新等待 ${DELAY_SECONDS}s..."
    else
      break
    fi
  done

  # 列出这次到底改了哪些文件
  CHANGED="$(changed_files "$PREV" "$CUR")"
  COUNT="$(printf '%s\n' "$CHANGED" | grep -c . || true)"

  echo "[$(date +'%H:%M:%S')] ✅ 保存完毕，共 ${COUNT} 个文件变化："
  bash "$NOTIFY" "🔍 检测到 ${COUNT} 个文件变化，开始门禁"
  printf '%s\n' "$CHANGED" | sed 's/^/    /'

  # 追加到日志，留个证据：改动确实落盘了
  {
    echo "[$(date +'%F %T')] ${COUNT} 个文件变化"
    printf '%s\n' "$CHANGED" | sed 's/^/    /'
    echo ""
  } >> "$CHANGE_LOG"

  PREV="$CUR"

  # 检查 + 部署
  echo ""
  if [ -f "$RUN_SCRIPT" ]; then
    bash "$RUN_SCRIPT"
  else
    echo "⚠️ 找不到 $RUN_SCRIPT"
  fi

  # 部署可能改动文件（pull / 构建），重新取基线，避免自己触发自己
  PREV="$(snapshot)"

  echo ""
  echo "================================================================"
  echo " 继续监听中 [$(date +'%H:%M:%S')]"
  echo "================================================================"
done
