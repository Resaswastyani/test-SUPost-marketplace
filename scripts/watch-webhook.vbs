' Runs scripts/watch-webhook.mjs without opening a console window.
' Scheduled hourly by Task Scheduler (task "supost-webhook-watch").
Set fso = CreateObject("Scripting.FileSystemObject")
Set sh = CreateObject("WScript.Shell")
sh.CurrentDirectory = fso.GetParentFolderName(fso.GetParentFolderName(WScript.ScriptFullName))
sh.Run "cmd /d /c node --env-file=.env.local scripts\watch-webhook.mjs >> scripts\.webhook-watch.log 2>&1", 0, True
