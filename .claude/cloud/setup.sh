#!/bin/bash
# Claude クラウド環境のセットアップスクリプト。
# claude.ai/code の環境設定ダイアログに貼り付けて使う（Ubuntu 24.04 / root で実行される）。
# package.json は Node 24.x を要求するが、クラウド環境の既定は Node 22 のため 24 を入れる。
# 許可ドメインに nodejs.org を追加しておくこと。

NODE_VERSION="$(cat .node-version 2>/dev/null || echo 24)"

if ! node --version 2>/dev/null | grep -q '^v24\.'; then
  npx -y n "$NODE_VERSION" || true
  hash -r
fi

node --version || true
npm --version || true
exit 0
