@echo off
:: GazeMail Reader — Stop Script
echo Stopping GazeMail Server...
taskkill /fi "WINDOWTITLE eq GazeMail Server" /f >nul 2>&1
echo Done.
