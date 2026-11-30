#!/usr/bin/env bash
#
# watch.sh —— 监听指定目录，一有稳定改动就喊一声
#
# 只负责"发现变化"，不管上传。
#   标准输出  只吐一行 CHANGED（给控制器读）
#   标准错误  给人看的详细信息
#
# 用法：bash script/autorun/watch.sh
#
set -u

HERE="$(cd "$(dirname "$0")" && pwd)"
PROJECT_DIR="$(cd "$HERE/../.." && pwd)"
SETTLE_SECONDS=10      # 连续这么多秒没新改动才算保存完

# 只监听这些路径（相对项目根）
# 白名单：名单以外的文件、以及工具自己产生的产物，天然不会被看见。
# 加新目录前先问一句：这里是人写的，还是工具生成的？只加前者。
WATCH_PATHS="public config"

cd "$PROJECT_DIR" || exit 1

echo "监听 $PROJECT_DIR/$WATCH_PATHS" >&2

# 快照：修改时间|大小|绝对路径，只扫 WATCH_PATHS 里的路径。
# 不扫全项目，就不用维护一堆排除名单（.git、qrcode.jpg、日志…）。
snapshot() {
  local p

  for p in $WATCH_PATHS; do
    [ -e "$PROJECT_DIR/$p" ] || continue
    find "$PROJECT_DIR/$p" -type f \
      -exec stat -c '%Y|%s|%n' {} + 2>/dev/null
  done | sort -t'|' -k3
}

# 两份快照一比，列出变化的绝对路径
changed_files() {
  diff <(printf '%s\n' "$1") <(printf '%s\n' "$2") \
    | awk -F'|' '/^[<>]/ { print $3 }' | sort -u
}

# 打印变化清单（走 stderr，不污染给控制器的信号）
report() {
  local list="$1" snaps="$2" p line t rel count

  count="$(printf '%s\n' "$list" | grep -c . || true)"

  echo "┌── 本次改动 ${count} 个文件 ──────────" >&2
  printf '%s\n' "$list" | while IFS= read -r p; do
    [ -z "$p" ] && continue
    line="$(printf '%s\n' "$snaps" | awk -F'|' -v f="$p" '$3 == f { print $1; exit }')"
    if t="$(date -d "@${line:-0}" +'%H:%M:%S' 2>/dev/null)"; then :
    else t="$(date -r "${line:-0}" +'%H:%M:%S' 2>/dev/null || echo '--:--:--')"; fi
    rel="${p#$PROJECT_DIR/}"
    echo "│ [$t] $rel" >&2
  done
  echo "└─────────────────────────────────────" >&2
}

PREV="$(snapshot)"

while true; do
  sleep 1
  CUR="$(snapshot)"
  [ "$CUR" = "$PREV" ] && continue

  echo "检测到改动，等 ${SETTLE_SECONDS}s 稳定..." >&2

  # 防抖：连续 SETTLE_SECONDS 秒没新改动才算保存完
  while true; do
    MARK="$(snapshot)"
    sleep "$SETTLE_SECONDS"
    CUR="$(snapshot)"
    [ "$CUR" = "$MARK" ] && break
    echo "还在改，再等 ${SETTLE_SECONDS}s..." >&2
  done

  report "$(changed_files "$PREV" "$CUR")" "$CUR"
  PREV="$CUR"

  # 唯一的信号：变化已稳定，可以开工了
  echo "CHANGED"
done
