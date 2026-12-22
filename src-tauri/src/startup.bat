@echo off
setlocal EnableExtensions DisableDelayedExpansion
title sync
if not defined SYNC_BOOT_EXE exit /b 1
"%SYNC_BOOT_EXE%" --startup-console
exit /b
