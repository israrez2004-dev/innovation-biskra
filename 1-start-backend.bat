@echo off
title BACKEND - DO NOT CLOSE THIS WINDOW
cd /d "C:\Users\Admin\Desktop\innovation-biskra-lot1-en"

echo [1/3] Patching SQL queries in Controllers...
powershell -NoProfile -Command "$old='SELECT * FROM projects'; $new='SELECT id, owner_id, department_id, title, description, objectives, domain, array_to_string(keywords, chr(44)) AS keywords, type, launch_date, progress_stage, progress_percent, validation_status, created_at, updated_at FROM projects'; foreach($f in @('backend\src\main\java\dz\univbiskra\innovation\project\ProjectController.java','backend\src\main\java\dz\univbiskra\innovation\admin\AdminController.java')) { $c = Get-Content $f -Raw; if ($c -match [regex]::Escape($old)) { $c = $c.Replace($old, $new); Set-Content $f $c -Encoding UTF8; Write-Host 'Patched:' $f } else { Write-Host 'Already patched or pattern missing:' $f } }"

echo [2/3] Compiling backend...
cd /d "C:\Users\Admin\Desktop\innovation-biskra-lot1-en\backend"
call "C:\Users\Admin\Tools\maven\apache-maven-3.10.3\bin\mvn.cmd" -q -DskipTests compile
if errorlevel 1 (
  echo COMPILE FAILED! Check errors above.
  pause
  exit /b 1
)

echo [3/3] Starting Spring Boot backend on port 8000...
echo DO NOT CLOSE THIS WINDOW!
call "C:\Users\Admin\Tools\maven\apache-maven-3.10.3\bin\mvn.cmd" -q spring-boot:run
pause