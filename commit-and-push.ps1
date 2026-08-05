# 临时放开当前进程的执行策略
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass

# 进入项目目录
Set-Location -LiteralPath "d:\code\date100Q"

Write-Host "=== 当前状态 ===" -ForegroundColor Cyan
git status --short

Write-Host "`n=== 暂存所有变更 ===" -ForegroundColor Cyan
git add .

Write-Host "`n=== 暂存后状态 ===" -ForegroundColor Cyan
git status --short

Write-Host "`n=== 提交 ===" -ForegroundColor Cyan
$commitMsg = @"
feat: 体验版 bug 修复 + 状态机完善

- answer 页：补充 submitted / revealed 状态 UI，修复提交后卡住
- history 页：past-items 增加 loading 态，避免误显示空记录
- guide 页：开始按钮导航逻辑修复
- profile 页：阶段/L3 持久化与描述
- question-swap：修复 dq_id 字段错误，防已答后换题
- 同步更新测试用例 schema
- 新增 sync / notice 单元测试
- 引入 pair-stage / pair-difficulty 阶段选择流程
"@
git commit -m $commitMsg

if ($LASTEXITCODE -ne 0) {
  Write-Host "`n[!] 提交失败，请检查上方错误" -ForegroundColor Red
  Read-Host "按回车关闭"
  exit 1
}

Write-Host "`n=== 推送到 origin/main ===" -ForegroundColor Cyan
$pushOutput = git push origin main 2>&1
$pushExit = $LASTEXITCODE

Write-Host $pushOutput

if ($pushExit -ne 0) {
  Write-Host "`n[!] push 失败" -ForegroundColor Red
  Write-Host "如果 main 受保护，先 push 到新分支再开 PR：" -ForegroundColor Yellow
  $branchName = "fix/experience-bugs-$(Get-Date -Format 'yyyyMMdd-HHmmss')"
  git checkout -b $branchName
  git push -u origin $branchName
  Write-Host "`n已推送到分支 $branchName" -ForegroundColor Green
  Write-Host "请到 https://github.com/Yi-87/date100Q 提 PR 合并到 main" -ForegroundColor Yellow
}

Write-Host "`n=== 提交记录 ===" -ForegroundColor Cyan
git log --oneline -3

Write-Host "`n[OK] 完成" -ForegroundColor Green
Read-Host "按回车关闭"
