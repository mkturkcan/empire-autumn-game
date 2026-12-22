@echo off
rem Double-click to play: builds the game (a few seconds) and opens it in a window of its own.
rem Leave this window open while you play. It closes when you close the game.
title Empire Autumn
cd /d "%~dp0"
where npm >nul 2>nul || (echo Node.js is missing. Install it from nodejs.org, then try again. & pause & exit /b 1)
if not exist node_modules call npm ci
if exist "public\scan\tex" goto build
echo The scanned textures are missing in this copy, because they are too large for GitHub.
echo They are free (CC0) and come from polyhaven.com, about 3.2 GB.
choice /c YN /m "Download them now"
if errorlevel 2 goto build
call node tools/scan-fetch.mjs
:build
rem Builds only when a source file has changed, and leaves the 3.4 GB of pictures where they are (tools/start.mjs).
node tools/start.mjs
if not errorlevel 1 exit /b 0
echo The start failed, see the messages above.
pause
