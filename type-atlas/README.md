# Type Atlas / 字体设计灵感库

[访问图集](https://watermelon-2026.github.io/type-atlas/) · [Figure Atlas](https://watermelon-2026.github.io/figure-atlas/)

从视频、纪录片、海报中观察文字如何组织画面。首版依据《字体设计收集》八页笔记做九件原创排版练习，没有公开上传 PPT 或原片截图。案例按应用场景、字的角色、设计手法组织，每件附布局拆解、使用说明和参考页码。

## 浏览与排版
- 大屏左侧固定介绍、搜索与筛选，右侧三列瀑布流；1240px 及以下两列。820px 及以下为上下布局，560px 及以下单列。
- 导航及说明用系统无衬线；中文展品使用 Noto Serif SC 子集，授权见 assets/OFL-NotoSerifSC.txt。字样是原创练习，不是对原片字体的识别或复刻。
- 三组筛选可叠加，组内单选。关键词检索标题、手法及说明。可以随机打开当前筛选结果，收藏保存在当前浏览器。
- 案例可通过 #case=ink-cut 一类链接直接打开。

## 维护
入口 index.html；案例数据 assets/cases.js；样式 assets/style.css；交互 assets/app.js。新增案例需填写唯一的 id 和递增的 no，注明参考来源。新字未覆盖到时会回落到系统字体，可按需扩充子集。

在父目录运行 python3 -m http.server 8000，打开 http://localhost:8000/type-atlas/。无构建或后端依赖。发布目录独立，不改个人主页或 Figure Atlas。
