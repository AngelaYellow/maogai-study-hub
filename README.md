# 毛概 2023 版 · 期末满分知识图谱与四题型训练系统 (`maogai-study-hub`)

严格以 **《毛泽东思想和中国特色社会主义理论体系概论（2023 年版）》** 原文为唯一准绳，结合李卫华老师期末考试风格（**单选 + 判断 + 填空 + A–E 五选不定项**）构建的全栈交互式冲刺系统：

- **五层递进知识图谱**：全书双螺旋总框架 → 章宏观逻辑线 → 节结构与关系图谱 → 100% 2023 版教材原话（支持一键挖空背诵 + 五选排比警示）→ 考研级易混对比矩阵。
- **四题型原生训练引擎**：单选、判断、真实填空（智能判分 + 手机自评）、A–E 五选不定项（错漏 0 分），每题标注来源（去年期末真题 / 雨课堂原题 / 2023 教材精编）与原话定位。
- **PC + 手机跨端实时同步（FastAPI + SQLite）**：自动记录错题、**连对 2 次消错**、节点熟背状态、个人笔记、模拟考战绩，支持一键 JSON 进度备份。
- **双脚本自动化质检**：`scripts/verify_content.py`（逐句核对 2023 教材原话）+ `scripts/audit_all_answers.py`（结构与答案零错审计）。

## 本地一键启动（默认端口 8001，与习概 8000 端口和平共存）

```powershell
# 1. 构建前端静态资源（首次或修改前端后运行）
cd web
npm install
npm run build

# 2. 启动全栈服务（同时提供 API + 前端页面）
cd ..\server
python -m uvicorn main:app --host 0.0.0.0 --port 8001
```

- **电脑浏览器打开**：`http://127.0.0.1:8001`
- **手机浏览器打开（同 Wi-Fi）**：`http://<你的电脑局域网IP>:8001`

## 同步到 GitHub 并部署到阿里云服务器

1. 在仓库根目录推送至 GitHub（`.gitignore` 已自动排除本地 `study.db` 与 `node_modules`）。
2. 在服务器拉取代码并构建前端：`git clone <REPO_URL> /opt/maogai-study-hub && cd /opt/maogai-study-hub/web && npm install && npm run build`
3. 一键安装 systemd 服务（端口 8001）：`sudo bash /opt/maogai-study-hub/deploy/deploy_maogai.sh`
