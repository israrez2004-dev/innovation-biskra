@echo off
title FRONTEND - DO NOT CLOSE THIS WINDOW
cd /d "C:\Users\Admin\Desktop\innovation-biskra-lot1-en\frontend"

if not exist node_modules (
  echo Installing npm packages...
  call npm install
)

if not exist .next (
  echo Building frontend...
  call npm run build
)

echo Starting Next.js on http://127.0.0.1:3000 ...
echo DO NOT CLOSE THIS WINDOW!
call npm run start
pause