# 中国历史简述

《中国历史简述》用 32 篇短文，从上古传说与早期文明讲到清帝退位，帮助读者快速了解中国历史的主要脉络。

**[在线阅读《中国历史简述》](https://pangchaoran.github.io/chinese-history-ebook/)**

按左右方向键切换篇目，按 Ctrl+K 或 ⌘K 搜索全书。阅读进度和书签保存在当前浏览器中。

## 更新与发布

修改 `md/` 中的篇目或 `ebook/` 中的阅读器后，推送到 `master`。GitHub Actions 会构建一次电子书，在内容变化时自动提交根目录的离线 HTML，并将同一份文件发布到 GitHub Pages。[查看发布记录](https://github.com/pangchaoran/chinese-history-ebook/actions/workflows/pages.yml)

请直接修改原稿或阅读器源码。发布完成后，在本地运行 `git pull --rebase` 即可获取最新离线版。

## 离线阅读

打开 [中国历史简述.html](./中国历史简述.html)，点击 **Download raw file** 下载，用浏览器打开即可。已下载的副本需要重新下载才能更新。

如需在发布前本地预览，在项目根目录使用 Node.js 20 或更高版本运行以下命令。

```sh
npm --prefix ebook install
npm --prefix ebook run build
```
