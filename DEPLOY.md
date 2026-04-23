# GitHub 部署指南

## 方法一：通过 GitHub 网页界面部署（推荐新手）

### 步骤 1：创建 GitHub 仓库
1. 访问 https://github.com/new
2. 填写仓库信息：
   - **Repository name**: `resume-screening`（或其他你喜欢的名字）
   - **Description**: HR 简历智能筛选系统
   - **Public**: 勾选（这样可以通过 GitHub Pages 访问）
   - **Add a README**: 不要勾选（我们已有 README）
3. 点击 **Create repository**

### 步骤 2：上传代码
在创建好的仓库页面：
1. 点击 **uploading an existing file** 链接
2. 拖拽或选择以下文件上传：
   - `index.html`
   - `styles.css`
   - `app.js`
   - `README.md`
3. 填写提交信息：
   - **Commit changes**: `Initial commit`
4. 点击 **Commit changes**

### 步骤 3：启用 GitHub Pages
1. 进入仓库的 **Settings** 标签
2. 左侧菜单点击 **Pages**
3. **Source** 部分选择：
   - Branch: `main` 或 `master`
   - Folder: `/ (root)`
4. 点击 **Save**
5. 等待几分钟，页面会显示访问链接：
   - `https://你的用户名.github.io/resume-screening/`

---

## 方法二：通过命令行部署（推荐开发者）

### 前提条件
- 安装 [Git](https://git-scm.com/)
- 安装 [GitHub CLI](https://cli.github.com/)（可选）
- 有 GitHub 账号

### 步骤 1：本地准备
```bash
# 进入项目目录
cd resume-screening

# 初始化 Git（如果还没初始化）
git init

# 添加所有文件
git add .

# 提交
git commit -m "Initial commit: HR Resume Screening Tool"
```

### 步骤 2：创建 GitHub 仓库并推送

#### 方式 A：使用 GitHub CLI
```bash
# 登录 GitHub
gh auth login

# 创建仓库
gh repo create resume-screening --public --source=. --push
```

#### 方式 B：手动创建
1. 访问 https://github.com/new 创建空仓库
2. 按页面提示执行：
```bash
# 添加远程仓库（替换为你的用户名）
git remote add origin https://github.com/你的用户名/resume-screening.git

# 推送代码
git branch -M main
git push -u origin main
```

### 步骤 3：启用 GitHub Pages
1. 访问 `https://github.com/你的用户名/resume-screening/settings/pages`
2. Source 选择 `main` 分支，`/(root)` 文件夹
3. 点击 Save
4. 等待几分钟后访问 `https://你的用户名.github.io/resume-screening/`

---

## 方法三：一键部署脚本

在项目目录下创建 `deploy.sh`：

```bash
#!/bin/bash

echo "🚀 开始部署简历筛选系统到 GitHub..."

# 检查是否有 Git
if ! command -v git &> /dev/null; then
    echo "❌ 请先安装 Git"
    exit 1
fi

# 获取 GitHub 用户名
echo "请输入你的 GitHub 用户名:"
read username

# 获取仓库名
echo "请输入仓库名（直接回车使用 resume-screening）:"
read repo_name
repo_name=${repo_name:-resume-screening}

# 初始化 Git（如果需要）
if [ ! -d ".git" ]; then
    git init
    git add .
    git commit -m "Initial commit"
fi

# 添加远程仓库
git remote remove origin 2>/dev/null
git remote add origin "https://github.com/$username/$repo_name.git"

# 推送代码
git branch -M main
git push -u origin main

echo "✅ 代码已推送到 GitHub"
echo ""
echo "下一步："
echo "1. 访问 https://github.com/$username/$repo_name/settings/pages"
echo "2. Source 选择 main 分支"
echo "3. 等待几分钟后访问 https://$username.github.io/$repo_name/"
```

然后执行：
```bash
chmod +x deploy.sh
./deploy.sh
```

---

## 🔧 自定义域名（可选）

如果你想使用自己的域名：

1. 在仓库根目录创建 `CNAME` 文件，内容为你的域名：
   ```
   hr.yourcompany.com
   ```

2. 在你的域名 DNS 设置中添加 CNAME 记录：
   - 主机记录: `hr`
   - 记录值: `你的用户名.github.io`

3. 在 GitHub Pages 设置中，Custom domain 处填写你的域名并保存

---

## 📝 后续更新代码

修改代码后，执行以下命令更新：

```bash
git add .
git commit -m "更新说明"
git push
```

GitHub Pages 会自动重新部署。

---

## ❓ 常见问题

### Q1: GitHub Pages 显示 404
- 确认仓库是 Public
- 确认 Pages 设置中选择了正确的分支
- 等待 2-3 分钟再刷新

### Q2: 样式没有生效
- 检查文件路径是否正确
- 清除浏览器缓存

### Q3: 如何添加密码保护？
GitHub Pages 不支持原生密码保护，可以：
- 使用 Cloudflare Access 添加认证
- 或部署到支持密码保护的服务器

---

## 📞 需要帮助？

提交 Issue: https://github.com/你的用户名/resume-screening/issues
