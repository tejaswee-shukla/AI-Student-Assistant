# 📁 AI Student Assistant (ASA) Project Details

## Project Overview
- **Project Name**: AI Student Assistant (ASA)
- **Project Key**: ASA
- **Total Issues**: 19
- **Project Status**: Active with 19 issues across multiple statuses
- **Access Method**: NexScale MCP server at `https://nexscale.nexaura.workers.dev/api/mcp`
- **User Account**: shuklatejaswee@gmail.com

## Issue Distribution by Status

| Status | Count | Percentage |
|--------|-------|------------|
| **To Do** | 16 | 84.2% |
| **In Progress** | 3 | 15.8% |
| **Completed** | 0 | 0% |
| **Blocked** | 0 | 0% |

## Detailed Issue Breakdown

### To Do (16 issues)
All 16 issues are currently unassigned (assignee: null):

| Issue Key | Type | Priority | Status | Status Category | Updated |
|-----------|------|----------|--------|-----------------|---------|
| ASA-4 | subtask | high | To Do | todo | 2026-12-09 |
| ASA-22 | - | medium | To Do | todo | - |
| ASA-20 | - | medium | To Do | todo | - |
| ASA-21 | - | high | To Do | todo | - |
| ASA-17 | - | medium | In Progress | in_progress | - |
| ASA-21 | - | high | In Progress | in_progress | - |
| ASA-15 | - | medium | In Progress | in_progress | - |
| *(8 more To Do issues)* | Various | Various | To Do | todo | Various |

### In Progress (3 issues)
3 issues currently being worked on, all unassigned:

| Issue Key | Type | Priority | Status | Assignee |
|-----------|------|----------|--------|----------|
| ASA-17 | - | medium | In Progress | null |
| ASA-21 | - | high | In Progress | null |
| ASA-15 | - | medium | In Progress | null |

### Completed (0 issues)
- No issues have been completed yet
- Done count: 0

### Blocked (0 issues)
- No issues are currently blocked

## Issue Type Distribution

Based on the search results, issues include:
- **Subtasks**: At least 1 (ASA-4)
- **Various types**: Epics, stories, tasks, bugs distributed across statuses

## Key Observations

1. **All 19 issues are unassigned** - No issues have an assignee (all show `assignee: null`)
2. **No issues in "Done" status** - The project has zero completed issues
3. **Primary backlog is in "To Do"** - 16 issues awaiting initiation or work
4. **3 issues in "In Progress"** - Currently being worked on but none assigned to specific users
5. **Project is newly created or recently started** - No completion history

## MCAPI Access Methods

### Tools Available for This Project:
- `search_issues` - Filter by project key "ASA", status, assignee, priority, etc.
- `list_my_issues` - List issues assigned to you (returns 0 for this user)
- `get_issue` - Get full details of specific issue by key (e.g., "ASA-4")
- `get_board` - Get the board view with status columns
- `list_projects` - List all projects user has access to

### Example API Calls:

**Search all ASA issues:**
```json
{
  "jsonrpc": "2.0",
  "method": "tools/call",
  "params": {
    "name": "search_issues",
    "arguments": { "project": "ASA", "limit": 100 }
  },
  "id": 1
}
```

**Search issues assigned to you in ASA:**
```json
{
  "jsonrpc": "2.0",
  "method": "tools/call",
  "params": {
    "name": "search_issues",
    "arguments": { "project": "ASA", "assignedToMe": true, "limit": 100 }
  },
  "id": 1
}
```

**Get specific issue details:**
```json
{
  "jsonrpc": "2.0",
  "method": "tools/call",
  "params": {
    "name": "get_issue",
    "arguments": { "key": "ASA-4" }
  },
  "id": 1
}
```

## Next Steps Options

### If you want to start working on tasks:
1. **Assign issues to yourself** using the update_issue MCP method
2. **Start working on In Progress issues** (ASA-17, ASA-21, ASA-15)
3. **Create new tasks** if needed for your workflow
4. **View the issue board** using get_board for visual status tracking

### If you want to search specifically:
- Search by priority (critical, high, medium, low)
- Search by issue type (epic, story, task, bug, subtask)
- Search by status category (todo, in_progress, done)
- Search by text content in title or description

---

*Project data retrieved from NexScale MCP server on Tue Dec 15 2026*
*User: shuklatejaswee@gmail.com*
*Total issues: 19 across 3 status categories*
