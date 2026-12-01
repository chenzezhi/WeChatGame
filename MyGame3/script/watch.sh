#!/usr/bin/env bash
#
# watch.sh —— 盯着本项目，谁变了就直接在控制台打一行
#
# 用法：
#   bash script/watch.sh                            只观察（默认）
#   ON_CHANGE=/path/x.sh bash script/watch.sh       变化稳定后执行 x.sh
#
# 只做一件事：文件一变，就在控制台打印"时间 + 相对路径"。
# 不写任何文件，看完就走。
#
set -u

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
ON_CHANGE="${ON_CHANGE:-}"     # 空 = 只观察
SETTLE_SECONDS=10              # 有 ON_CHANGE 时，等这么久没新改动才执行

cd "$PROJECT_DIR" || { echo "[错误] 无法进入项目目录：$PROJECT_DIR" >&2; exit 1; }

echo "监听 $PROJECT_DIR"
if [ -n "$ON_CHANGE" ]; then
  echo "变化后执行 $ON_CHANGE"
else
  echo "只观察，不执行"
fi

# 快照：每个文件的 修改时间|大小|绝对路径，按路径排序
snapshot() {
  find "$PROJECT_DIR" -type f \
    ! -path "*/.git/*" \
    ! -path "*/node_modules/*" \
    ! -name '变化日志.txt' \
    ! -name '检查日志.txt' \
    -exec stat -c '%Y|%s|%n' {} + 2>/dev/null | sort -t'|' -k3
}

# 两份快照一比，列出变化的绝对路径
changed_files() {
  diff <(printf '%s\n' "$1") <(printf '%s\n' "$2") \
    | awk -F'|' '/^[<>]/ { print $3 }' | sort -u
}

# 打印一条：时:分:秒 + 相对项目根的路径
# list  - 变化的绝对路径，一行一个
# snaps - 当前快照，用来查修改时间
report() {
  local list="$1"
  local snaps="$2"
  local p line t rel

  printf '%s\n' "$list" | while IFS= read -r p; do
    [ -z "$p" ] && continue

    # 从快照里取这个文件的修改时间
    line="$(printf '%s\n' "$snaps" | awk -F'|' -v f="$p" '$3 == f { print $1; exit }')"

    # 项目根之下的相对路径
    rel="${p#$PROJECT_DIR/}"

    # epoch → 时:分:秒；GNU date 用 -d，老系统退回 -r
    if t="$(date -d "@${line:-0}" +'%H:%M:%S' 2>/dev/null)"; then :
    else t="$(date -r "${line:-0}" +'%H:%M:%S' 2>/dev/null || echo '--:--:--')"; fi

    echo "[$t]  $rel"
  done
}

PREV="$(snapshot)"

while true; do
  sleep 1
  CUR="$(snapshot)"

  # 没变化就继续等
  [ "$CUR" = "$PREV" ] && continue

  report "$(changed_files "$PREV" "$CUR")" "$CUR"
  PREV="$CUR"

  # 需要自动执行时，先等它稳定，别在保存到一半就打包
  if [ -n "$ON_CHANGE" ] && [ -f "$ON_CHANGE" ]; then
    while true; do
      MARK="$(snapshot)"
      sleep "$SETTLE_SECONDS"
      CUR="$(snapshot)"
      [ "$CUR" = "$MARK" ] && break
      echo "还在改，再等 ${SETTLE_SECONDS}s..."
    done

    bash "$ON_CHANGE"
    PREV="$(snapshot)"   # 部署可能改动文件，重新取基线
  fi
done
