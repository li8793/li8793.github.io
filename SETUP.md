# 映集 · 云端功能配置指南

实现：**邮箱/手机号登录**、**片单云同步**、**1–5 星评分**、**看过标记**。

---

## 一、创建 Supabase 项目（约 5 分钟）

1. 打开 [https://supabase.com](https://supabase.com) 注册（可用 GitHub 登录）
2. **New Project** → 选区域（推荐 `Northeast Asia (Tokyo)` 或 `Southeast Asia`）
3. 设置数据库密码并创建
4. 进入 **Project Settings → API**
5. 复制：
   - **Project URL**
   - **anon public** key
6. 打开本站的 `config.js`，填入：

```js
SUPABASE_URL: "https://你的项目.supabase.co",
SUPABASE_ANON_KEY: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
```

---

## 二、建表（必须）

1. 打开 Supabase 控制台 → **SQL Editor**
2. 新建 Query，把 `schema.sql` 全文粘贴进去
3. 点击 **Run**

成功后应看到 `profiles` / `favorites` / `ratings` / `watched` 四张表。

---

## 三、开启登录方式

### 1. 邮箱登录（推荐先开）

- **Authentication → Providers → Email** → 启用
- 建议关闭 “Confirm email”（开发阶段），正式上线再开

### 2. 手机号登录（中国短信）

Supabase 默认短信走 Twilio，国内到达率一般。可选：

**方案 A：Twilio（国际号相对容易）**

1. Authentication → Providers → Phone → Enable
2. 配置 Twilio Account SID / Auth Token / Message Service SID

**方案 B：国内短信（阿里云 / 腾讯云）**

需要写 Edge Function 转发短信，步骤较复杂。可先只上邮箱，手机号后续再接。

本站 UI 已预留「手机号 + 验证码」入口；未配置短信时会提示。

### 3. 微信登录

微信网页登录需要：

1. [微信开放平台](https://open.weixin.qq.com/) 注册开发者并认证（300 元/年）
2. 创建「网站应用」拿到 AppID / AppSecret
3. 在 Supabase：**Authentication → Providers → 选一个自定义 OAuth**，或使用社区 WeChat 方案

本站登录页有「微信登录」按钮；未配置时点击会提示配置说明。

> 个人站若暂时不做微信，可在 `config.js` 里设 `ENABLE_WECHAT_LOGIN: false`。

---

## 四、验证是否生效

1. 打开站点 → 点「登录」
2. 用邮箱注册一个账号
3. 进入某部电影详情 → 点星星评分、点「看过」、点「加入片单」
4. 换浏览器或无痕窗口再登录，片单/评分应还在

未填写 `config.js` 时，会自动使用**本地模式**（localStorage），功能仍可用，只是不同步。

---

## 五、安全说明

- 前端只用 **anon key**，不要把 `service_role` key 写进网页
- 表已开 Row Level Security，用户只能读写自己的数据
- GitHub Pages 是纯静态，密钥暴露在前端是正常的（anon key 本身就是公开用的）

---

## 六、费用

Supabase 免费档大致包含：

- 5 万月活用户量级
- 500 MB 数据库
- 个人站点通常长期够用

超出再升级即可。
