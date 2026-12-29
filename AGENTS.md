# 风屿飞驰开发约定

- 在本项目的 Git 仓库中继续开发。开始时查看工作区与当前分支，保留用户尚未提交的修改。按功能形成可追溯的提交，记录改动原因和验证结果。用户要求后续进展同步到 `origin` 的仓库 `huangqi0726/isla-rush`。
- 可拆分的任务尽量安排多个子代理并行。共同修改路网、存档或界面前约定好接口和负责文件，由主线程汇总验证。
- 地图使用米作为长度单位，驾驶按 100 Hz 固定步长运行。向存档支持的赛事、地标、特技和纪念品列表添加项目时，保留旧索引或提供迁移逻辑。
- 按改动范围选择验证方法。`npm test` 检查游戏规则，`npm run test:all-routes` 覆盖全部车型与难度，`npm run verify` 验证测试、标准路测、构建和启动器。画面改动通过 `test/visual.html` 做实机复查。
- 用户需要可游玩的更新时，用 `npm run verify` 和 `npm run package:play` 重建并核对发行包。保留 GitHub Releases 的 `ISLA-RUSH.html` 和 `ISLA-RUSH-Play.zip` 这两个附件名。发布后核对远端提交、附件与本地校验和。README 的下载入口指向最新发行版。
- 用户要求只使用 `main` 分支。GitHub Pages 从 `main` 的 `/docs` 发布。更新线上游戏时运行 `npm run build:pages`，将网页构建和对应源码一起提交到 `main`。发布后验证 `https://huangqi0726.github.io/isla-rush/`。保留用户选择的仓库可见性。凭据、缓存、测试副本和用户存档留在仓库之外。
