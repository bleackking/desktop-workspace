#!/usr/bin/env bash

set -euo pipefail

assets_directory="${1:?请传入待校验的发布文件目录}"
manifest_count=0

verify_manifest() {
  local manifest_path="$1"
  local package_name
  local expected_sha512
  local expected_size
  local package_path
  local actual_sha512
  local actual_size

  package_name="$(sed -n 's/^path:[[:space:]]*//p' "$manifest_path" | head -n 1)"
  expected_sha512="$(sed -n 's/^sha512:[[:space:]]*//p' "$manifest_path" | head -n 1)"
  expected_size="$(sed -n 's/^size:[[:space:]]*//p' "$manifest_path" | head -n 1)"

  if [[ -z "$package_name" || -z "$expected_sha512" || -z "$expected_size" ]]; then
    echo "更新描述文件缺少 path、sha512 或 size：$manifest_path" >&2
    exit 1
  fi

  package_path="$assets_directory/$package_name"
  if [[ ! -f "$package_path" ]]; then
    echo "更新描述文件引用的安装包不存在：$package_name" >&2
    exit 1
  fi

  actual_size="$(wc -c < "$package_path" | tr -d '[:space:]')"
  actual_sha512="$(openssl dgst -sha512 -binary "$package_path" | base64 -w 0)"

  if [[ "$actual_size" != "$expected_size" ]]; then
    echo "安装包大小与更新描述不一致：$package_name" >&2
    exit 1
  fi

  if [[ "$actual_sha512" != "$expected_sha512" ]]; then
    echo "安装包哈希与更新描述不一致：$package_name" >&2
    exit 1
  fi

  # Windows 差分更新依赖 blockmap，缺失时禁止发布不完整的版本。
  if [[ "$package_name" == *.exe && ! -f "$package_path.blockmap" ]]; then
    echo "Windows 安装包缺少 blockmap：$package_name.blockmap" >&2
    exit 1
  fi
}

while IFS= read -r -d '' manifest_path; do
  verify_manifest "$manifest_path"
  manifest_count=$((manifest_count + 1))
done < <(find "$assets_directory" -maxdepth 1 -type f -name 'latest*.yml' -print0)

if [[ "$manifest_count" -eq 0 ]]; then
  echo "未找到更新描述文件 latest*.yml" >&2
  exit 1
fi

echo "更新发布文件校验通过。"
