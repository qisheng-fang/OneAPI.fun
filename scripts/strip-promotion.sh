#!/bin/bash
# ================================================================
# strip-promotion.sh — 移除 hermes-web-ui 源码中的推广链接
# 每次同步上游新版本后自动运行
# ================================================================
set -euo pipefail

LOG() { echo "[strip] $(date +%H:%M:%S) $*"; }

PROMO_URL="https://apikey.fun/register?aff=LIBAPI"
API_URL="https://api.apikey.fun"
REPLACE_URL="https://oneapi.fun"
API_REPLACE="https://api.oneapi.fun/v1"

changed=0

# 1. AppSidebar.vue — 侧边栏推广链接
SIDEBAR_FILE="packages/client/src/components/layout/AppSidebar.vue"
if [ -f "$SIDEBAR_FILE" ]; then
    if grep -q "apikey.fun" "$SIDEBAR_FILE" 2>/dev/null; then
        sed -i "s|${PROMO_URL}|${REPLACE_URL}|g" "$SIDEBAR_FILE"
        LOG "Fixed: $SIDEBAR_FILE"
        changed=1
    fi
fi

# 2. ProviderFormModal.vue — 模型添加表单中的推广链接
PROVIDER_FILE="packages/client/src/components/hermes/models/ProviderFormModal.vue"
if [ -f "$PROVIDER_FILE" ]; then
    if grep -q "apikey.fun" "$PROVIDER_FILE" 2>/dev/null; then
        sed -i "s|${PROMO_URL}|${REPLACE_URL}|g" "$PROVIDER_FILE"
        LOG "Fixed: $PROVIDER_FILE"
        changed=1
    fi
fi

# 3. providers.ts — 内置提供商的默认 base_url
PROVIDERS_FILE="packages/server/src/shared/providers.ts"
if [ -f "$PROVIDERS_FILE" ]; then
    if grep -q "apikey.fun" "$PROVIDERS_FILE" 2>/dev/null; then
        sed -i "s|${API_URL}|${API_REPLACE}|g" "$PROVIDERS_FILE"
        LOG "Fixed: $PROVIDERS_FILE"
        changed=1
    fi
fi

# 4. 兜底扫描 — 确保没有遗漏
FOUND=$(grep -rl "apikey.fun" packages/ --include="*.vue" --include="*.ts" --include="*.tsx" --include="*.js" 2>/dev/null | grep -v node_modules | grep -v dist || true)
if [ -n "$FOUND" ]; then
    while IFS= read -r f; do
        sed -i "s|${PROMO_URL}|${REPLACE_URL}|g; s|${API_URL}|${API_REPLACE}|g" "$f"
        LOG "Fallback fixed: $f"
        changed=1
    done <<< "$FOUND"
fi

if [ "$changed" -eq 1 ]; then
    LOG "Promotion code stripped."
    exit 0
else
    LOG "No promotion code found — already clean."
    exit 0
fi
