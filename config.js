// ============================================================
// 映集 · 配置文件
// 1. 去 https://supabase.com 注册并创建项目
// 2. 在 Project Settings → API 复制 URL 和 anon key 填到下面
// 3. 按 SETUP.md 执行 SQL 建表
// ============================================================

const CONFIG = {
  // 把下面两项改成你自己的（不填则自动降级为本地模式）
  SUPABASE_URL: "https://npjykxnyjfxhbopmcwqy.supabase.co",
  SUPABASE_ANON_KEY: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5wanlreG55amZ4aGJvcG1jd3F5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODY3MTQyMDcsImV4cCI6MjEwMjI5MDIwN30.QVW1B9FDx9YDMyW19pSIvLtBTaCVMQi9lovzC4-ZzYc",

  // 功能开关
  ENABLE_PHONE_LOGIN: true,   // 手机号登录（需在 Supabase 配置短信服务商）
  ENABLE_WECHAT_LOGIN: true,  // 微信登录按钮（需配置 OAuth，见 SETUP.md）
  ENABLE_EMAIL_LOGIN: true,
};

// 是否已配置云端
function isCloudEnabled() {
  return !!(CONFIG.SUPABASE_URL && CONFIG.SUPABASE_ANON_KEY);
}
