# 中国历史简述

**[在线阅读《中国历史简述》](https://pangchaoran.github.io/chinese-history-ebook/)**

全书从上古传说讲到清朝。按左右方向键切换篇目，按 Ctrl+K 或 ⌘K 搜索全书。阅读进度和书签保存在当前浏览器中。

## 更新与发布

修改 `md/` 中的篇目或 `ebook/` 中的阅读器后，推送到 `master`。GitHub Actions 会重新构建电子书，并将生成的单文件 HTML 发布到 GitHub Pages。[查看发布记录](https://github.com/pangchaoran/chinese-history-ebook/actions/workflows/pages.yml)

## 离线阅读

下载仓库中的 [中国历史简述.html](./中国历史简述.html)，用浏览器打开即可。在线发布不会改写仓库里的离线文件。如需同步更新离线版，在项目根目录使用 Node.js 20 或更高版本运行以下命令，再提交生成的 HTML。

```sh
npm --prefix ebook install
npm --prefix ebook run build
```
