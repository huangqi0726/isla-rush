# 风屿飞驰 · 美术手记

车身、轮胎、植被、建筑、海岛地表和赛事设施均为本项目原创的程序化几何。日照、水面和后处理通过 Three.js Shading Language 实时渲染。

## 车手与岛民

[季遥](gallery/jiyao.jpg)是 28 岁的男拉力车手。深栗短发、薄框琥珀护目镜、橙色颈巾和腰间旁轴相机勾出他的轮廓。夹克背后保留一只飞翔的鹈鹕。他与[阿岚](gallery/friends.jpg)共用岛民的面部建模方式，头部、眼睛与嘴部使用着色的三维网格。眉峰、眼神和笑容随角度与动作呈现。

近景全身模型按路面高度放置鞋底，再从髋部解算膝关节。步幅与脚步声按实际行走距离推进。坐进汽车时换成驾驶模型，手腕和座舱使用同一组方向盘位置、倾角和半径。合影使用两名角色在各自工作地点的真实模型，手记、摄影模式和驾驶过程中使用同一个角色身份。

## 晚霞天空贴图

使用内置 ImageGen 生成 [public/sunset.png](../public/sunset.png)。以下为完整提示词。

> Use case: stylized-concept. Asset type: horizontal wraparound sky panorama texture for the upper sky dome of a beautifully art-directed stylized 3D driving game, very wide 3:1 landscape. Pure SKY ONLY, with an unobstructed horizon at the very bottom edge. A radiant tropical sunset above the sea, viewed from just above the horizon. A rich soft clear periwinkle blue at the top, transitioning through lavender to pink coral, apricot, and glowing peach gold at the bottom. Dramatic light catching the edges of sculpted cotton candy cumulus, painterly flat shapes in elegant layers, glowing buttery yellow wisps, deep dusty mauve undersides to the clouds. Long thin broken streaks sitting low over the horizon and two or three larger fluffy cloud formations higher in the air around the outer thirds. Sun is just below the bottom edge at the center, unseen, its dreamy peach light washes the sky from the center, leaving an opening in the clouds at bottom center. Peaceful vacation atmosphere. Sophisticated illustrated background painting, graphic silhouettes, softly beveled light, clean smooth gradients, subtle elegant stylization like an exquisite animated summer vacation film matte painting. The skyline is at the bottom, all the way down. Keep left and right edge colors similar for seamless horizontal tiling. There is ONLY SKY. No visible sun disc, moon, stars, birds, mountains, ocean, land, cars, people, text, logo, UI or frame. Cinematic ultrawide panoramic aspect ratio.

## 晴昼天空贴图

使用内置 ImageGen 生成 [public/daylight.png](../public/daylight.png)。以下为完整提示词。

> Use case: stylized-concept. Asset type: pure sky texture to wrap around a 3D driving game's sky dome. A single ultrawide horizontal panorama 3:1 aspect. An exuberant clear early afternoon blue summer sky above a tropical island, with bright sunlit puffy cumulus clouds, crystal turquoise atmospheric perspective, elegant broken wispy trails. Pale luminous mint blue and soft cream at the very bottom edge, rich fresh cobalt blue overhead. The very bottom edge is where the horizon would be. Scattered billowing creamy white clouds with gentle lavender and periwinkle shadow shapes sweep along the middle and lower thirds in beautiful layered shapes. A few bold cloud towers in outer thirds. Blue sky is the main area, a little less cloudy in the center 20%. Painterly animation film-quality background illustration, clean stylized graphic shapes, elegant rich lighting, soft sculpted volume, tiny details. Beautiful family vacation on a Mediterranean coast mood. Only an unobstructed view of the sky. No visible sun or moon, no land, mountains, ocean or ground, no characters, birds, vehicles, planes, icons, letters, text or logos, no frame. Keep left and right edges similar.

## 群岛与街区设计

整座群岛使用原创的微缩模型。海岸的栈桥与街市、雪峰的小木屋和缆车、沙漠的砂岩门和绿洲、森林的杉树和瀑布共用一套比例。车身清漆、玻璃和湿路通过着色器模拟天空与环境高光。时间控制光线方向、调色、星月和灯光。风吹动植被，气候决定降水、雾和沙尘。

霓湾市的站前建筑和斜向斑马线借鉴了[东京官方旅游指南中的涩谷站前](https://www.gotokyo.org/en/destinations/western-tokyo/shibuya/index.html)。高架下的窄店面、灯笼和暖帘参考[新桥与汐留的街区资料](https://www.gotokyo.org/en/destinations/central-tokyo/shiodome-and-shimbashi/index.html)及[东京横丁指南](https://www.gotokyo.org/en/story/guide/drink-and-dine-like-a-local-a-guide-to-exploring-yokocho-alleyways/index.html)。街道、站台、店面、招牌和广告均为游戏重新设计的内容。游戏采用虚构的城市路网。

岚川高原在长直道边种成排的柏树，用紫花和金色麦田标出山势。三个不同颜色的桥拱横跨河谷，牧场布置红顶谷仓、石头小屋和转动的磨坊。烬潮火山用深色岩柱衬托熔岩裂纹，山脚的彩池和盐床以浅蓝、硫黄和乳白色区分。涨潮时沙脊被水覆盖，红绿浮标保留通行方向。

地图和护照的七张地区封面直接取自实机。打开 [实拍图库](gallery) 可在仓库里浏览图片。要操作同机位对比滑块，先下载源码，再从本机打开 `docs/compare/index.html`。

电台与预览片使用本项目此前通过 Sound 生成的原创配乐《Tangerine》。车辆与环境音效由 Web Audio 实时合成。
