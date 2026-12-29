@echo off
setlocal EnableExtensions DisableDelayedExpansion
title ISLA RUSH
chcp 65001 >nul
echo 正在启动「风屿飞驰」...
pushd "%~dp0" || goto :folder_error
set "game=%~dp0portable\ISLA-RUSH.html"
if not exist "%game%" goto :incomplete
if not exist "%~dp0scripts\play.mjs" goto :offline
where.exe node.exe >nul 2>&1
if errorlevel 1 goto :offline
node.exe "%~dp0scripts\play.mjs" --open
if errorlevel 2 goto :manual
if errorlevel 1 goto :offline
popd
exit /b 0

:offline
echo 将使用本地单文件版。
ver >nul
if exist "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" (
  start "" "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" --new-window "%game%"
) else (
  start "" "%game%"
)
if errorlevel 1 goto :manual
popd
exit /b 0

:incomplete
echo 当前文件夹没有预编译的游戏。GitHub 的源码包需要先构建。
echo 请从下面的 Releases 页面下载 ISLA-RUSH-Play.zip，完整解压后再双击启动游戏。
echo https://github.com/huangqi0726/isla-rush/releases/latest
echo 如果只想下载一个文件，请选择 ISLA-RUSH.html，下载后双击打开。
echo 开发者可在项目根目录运行 npm ci 和 npm run portable 生成游戏。
popd
pause
exit /b 1
:manual
echo 如需手动打开，请使用浏览器打开以下文件
echo "%game%"
popd
pause
exit /b 1

:folder_error
echo 无法打开游戏目录。请将整个压缩包解压到本地文件夹后再试。
pause
exit /b 1
