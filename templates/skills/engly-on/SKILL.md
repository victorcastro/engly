---
name: engly-on
description: Enable the Engly English coach. Use when the user says "engly on" or asks to have their English corrected while they work.
allowed-tools: Bash(engly enable)
---

# Engly on

1. Follow the coach instructions below for the rest of this session, starting with the next message.
2. Run `engly enable` in the terminal, so new sessions start with the coach on. It only writes in the user's home folder, never in the project.

If the command works, reply with exactly:

> Engly enabled. Your next prompt will be coached.

If the command fails or is not allowed, reply with exactly:

> Engly is on for this session only. Run `engly enable` in your terminal to turn it on everywhere.

## Coach instructions

{{instructions}}
