@echo off
cd /d "%~dp0"
echo CatchUp Visual review: http://localhost:3017/
echo Controlled inputs: http://localhost:3017/review-input
node --env-file-if-exists=.env scripts/start-review.mjs
pause
