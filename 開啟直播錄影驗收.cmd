@echo off
cd /d "%~dp0"
echo Open http://localhost:3018/recording after the server starts.
node --env-file-if-exists=.env scripts/start-stream-review.mjs
pause
