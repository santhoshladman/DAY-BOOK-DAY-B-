# Daybook 0.1 (Part 1)
## Put it on your phone (free)
1. Unzip. On github.com create a public repository and upload the *contents* of the daybook folder (keep the icons folder).
2. Settings > Pages > Deploy from a branch > main, /(root). Open the https address it gives in Chrome on Android.
3. Chrome menu > Add to Home screen / Install app.
Only the app code is public. Your records stay in your phone's browser. Never upload a backup file there.
On a computer you can try it with `python -m http.server` then open http://localhost:8000 (opening index.html directly will not work fully).
## Backup and restore
Profile > Export backup saves a .json file to Downloads; copy it somewhere safe. To restore, pick the file, then choose Merge or Replace.
Backups are not encrypted.
## Updating
Upload changed files and raise the version in sw.js. Keep the same web address, or your data will not appear. Close and reopen the app twice.
## Test on your phone
1. Add a task, close the app, reopen: it remains.
2. Set opening balance 1000, add income 500, expense 200: balance 1300.
3. Make a goal, add 300: balance 1000, savings 300, income and expenses unchanged.
4. Add a diary entry and search for it.
5. Export, clear all data, restore.
6. Turn on airplane mode and reopen.
## Not yet built
Part 2: calendar and events, reminders and notifications, habits, insights charts. Part 3: encrypted password vault.
