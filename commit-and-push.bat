@echo off
chcp 65001 >nul
cd /d d:\code\date100Q

echo === 当前状态 ===
git status --short

echo.
echo === 暂存所有变更 ===
git add .

echo.
echo === 暂存后状态 ===
git status --short

echo.
echo === 提交 ===
git commit -m "feat: 体验版 bug 修复 + 状态机完善

- answer 页：补充 submitted / revealed 状态 UI，修复提交后卡住
- history 页：past-items 增加 loading 态，避免误显示空记录
- guide 页：开始按钮导航逻辑修复
- profile 页：阶段/L3 持久化与描述
- question-swap：修复 dq_id 字段错误，防已答后换题
- 同步更新测试用例 schema
- 新增 sync / notice 单元测试
- 引入 pair-stage / pair-difficulty 阶段选择流程"

if errorlevel 1 (
  echo.
  echo [!] 提交失败，请检查上方错误
  pause
  exit /b 1
)

echo.
echo === 推送到 origin/main ===
git push origin main

if errorlevel 1 (
  echo.
  echo [!] push 失败，尝试切新分支再推
  for /f "delims=" %%i in ('powershell -NoProfile -Command "Get-Date -Format ''yyyyMMdd-HHmmss''"') do set TIMESTAMP=%%i
  set BRANCH=fix/experience-bugs-%TIMESTAMP%
  git checkout -b %BRANCH%
  git push -u origin %BRANCH%
  echo.
  echo 已推送到分支 %BRANCH%
  echo 请到 https://github.com/Yi-87/date100Q 提 PR 合并到 main
)

echo.
echo === 提交记录 ===
git log --oneline -3

echo.
echo [OK] 完成
pause
