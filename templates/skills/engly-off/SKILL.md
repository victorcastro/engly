---
name: engly-off
description: Disable the Engly English coach. Use when the user says "engly off" or asks to stop having their English corrected.
allowed-tools: Bash(engly disable)
---

# Engly off

1. Stop adding Engly notes and stop correcting the user's English, starting now.
2. Run `engly disable` in the terminal, so new sessions start with the coach off. It only writes in the user's home folder, never in the project.

If the command works, reply with exactly:

> Engly disabled. Say "engly on" to enable it again.

If the command fails or is not allowed, reply with exactly:

> Engly paused for this session only. Run `engly disable` in your terminal to turn it off everywhere.

Then keep working normally.
