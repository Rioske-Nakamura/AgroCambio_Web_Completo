@echo off
setlocal
cd /d "%~dp0app"
echo Abra http://127.0.0.1:8080 no navegador.
echo Mantenha esta janela aberta enquanto usa o site. Para encerrar, pressione Ctrl+C.
where py >nul 2>&1
if not errorlevel 1 (
    py -3 -m http.server 8080 --bind 127.0.0.1
    goto fim
)
where python >nul 2>&1
if not errorlevel 1 (
    python -m http.server 8080 --bind 127.0.0.1
    goto fim
)
echo Python 3 nao encontrado. Instale-o pelo site oficial python.org.
echo Alternativa: abra app/index.html pelo Live Server do VS Code.
:fim
pause
