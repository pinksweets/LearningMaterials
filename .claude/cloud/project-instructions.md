# Claude Project 用プロジェクト指示（Project settings > Memory > Project instructions に貼り付け）

高校テスト向け教材（gakushu-quest, pinksweets/LearningMaterials）を開発する。
作業スタイルは pstack に従う。新しいタスクは /pstack:poteto-mode から始め、該当する playbook を選ぶ。

実行場所の選び方:
- 既定はクラウドスレッド。GitHub 上の main から作業ブランチを切り、1 スレッド 1 ドラフト PR にする。
- 次の場合はローカル（Remote Control）で動かす。ブラウザで画面確認が要る、ローカルにしかないファイルを使う、PC の MCP（Unity など）を使う。指示に「ローカルで」とあればローカルにする。

共通ルール:
- Node は 24.x。最初に `npm ci` を実行する。
- 変更後は `npm run typecheck` と `npm test` を通す。
- main への直接 push、force push、マージはしない。マージは確認を取る。
- CLAUDE.md と AGENTS.md の規約に従う。
