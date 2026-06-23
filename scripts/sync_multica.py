#!/usr/bin/env python3
"""Preview or push local backlog tasks to Multica."""

from __future__ import annotations

import argparse
import json
import shutil
import subprocess
import sys
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BACKLOG_PATH = ROOT / ".multica" / "tasks" / "backlog.json"
PROJECT_CONFIG_PATH = ROOT / ".multica" / "project.json"
SUPPORTED_STATUSES = {"backlog", "todo", "in_progress", "done", "blocked"}
SUPPORTED_PRIORITIES = {"low", "medium", "high", "urgent"}


def load_backlog() -> dict:
    if not BACKLOG_PATH.exists():
        raise FileNotFoundError(f"Backlog file not found: {BACKLOG_PATH}")
    return json.loads(BACKLOG_PATH.read_text(encoding="utf-8"))


def load_project_config() -> dict:
    if not PROJECT_CONFIG_PATH.exists():
        return {}
    return json.loads(PROJECT_CONFIG_PATH.read_text(encoding="utf-8"))


def normalize_status(value: str) -> str:
    return value if value in SUPPORTED_STATUSES else "backlog"


def normalize_priority(value: str) -> str:
    return value if value in SUPPORTED_PRIORITIES else "medium"


def resolve_multica_bin() -> str | None:
    candidates = [
        os.environ.get("MULTICA_BIN"),
        shutil.which("multica"),
        str(Path.home() / ".local" / "bin" / "multica"),
    ]
    for candidate in candidates:
        if candidate and Path(candidate).exists():
            return candidate
    return None


def resolve_project_id(cli_value: str | None) -> str | None:
    if cli_value:
        return cli_value
    if os.environ.get("MULTICA_PROJECT_ID"):
        return os.environ["MULTICA_PROJECT_ID"]
    project_config = load_project_config()
    return project_config.get("projectId")


def build_description(task: dict) -> str:
    acceptance = "\n".join(f"- {item}" for item in task.get("acceptance", []))
    lines = [
        f"任务编号：{task.get('id', 'N/A')}",
        f"所属 Epic：{task.get('epic', '未分类')}",
        f"负责人：{task.get('owner', '未指定')}",
        "",
        task.get("description", "").strip(),
    ]
    if acceptance:
        lines.extend(["", "验收标准：", acceptance])
    return "\n".join(line for line in lines if line is not None).strip()


def build_command(task: dict, multica_bin: str, project_id: str) -> list[str]:
    title = task.get("title", "").strip()
    if not title:
        raise ValueError(f"Task {task.get('id', 'UNKNOWN')} is missing title")
    return [
        multica_bin,
        "issue",
        "create",
        "--title",
        title,
        "--description",
        build_description(task),
        "--status",
        normalize_status(task.get("status", "backlog")),
        "--priority",
        normalize_priority(task.get("priority", "medium")),
        "--project",
        project_id,
    ]


def run_command(command: list[str]) -> int:
    result = subprocess.run(command, check=False)
    return result.returncode


def main() -> int:
    parser = argparse.ArgumentParser(description="Sync local backlog tasks to Multica")
    parser.add_argument("--push", action="store_true", help="Push tasks to Multica instead of previewing")
    parser.add_argument("--project-id", help="Multica project ID. Defaults to .multica/project.json or MULTICA_PROJECT_ID")
    args = parser.parse_args()

    backlog = load_backlog()
    tasks = backlog.get("tasks", [])
    if not tasks:
        print("No tasks found in backlog.")
        return 0

    multica_bin = resolve_multica_bin()
    if multica_bin is None:
        print("multica CLI is not installed or not in PATH.", file=sys.stderr)
        print("Install it or set MULTICA_BIN, then rerun.", file=sys.stderr)
        return 1

    project_id = resolve_project_id(args.project_id)
    if not project_id:
        print("Multica project ID is missing.", file=sys.stderr)
        print("Set --project-id, MULTICA_PROJECT_ID, or .multica/project.json.", file=sys.stderr)
        return 1

    commands = [build_command(task, multica_bin, project_id) for task in tasks]

    if not args.push:
        print(f"Project: {backlog.get('project', 'unknown')}")
        print(f"Project ID: {project_id}")
        print(f"Multica CLI: {multica_bin}")
        print(f"Tasks: {len(tasks)}")
        print("")
        for command in commands:
            print(" ".join(json.dumps(part, ensure_ascii=False) for part in command))
        return 0

    failed = 0
    for command in commands:
        code = run_command(command)
        failed += 0 if code == 0 else 1

    if failed:
        print(f"{failed} task(s) failed to sync.", file=sys.stderr)
        return 1

    print(f"Synced {len(commands)} task(s) to Multica.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
