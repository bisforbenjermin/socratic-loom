Day 1 Afternoon: Storage Layer + Event Logger

Read @CLAUDE.md. Read `shared/types.ts` to see the schemas we defined this morning.

TASK 1: Build the StorageService interface and FileStorageService implementation in `server/src/storage.ts`.

StorageService interface methods:
- saveProject / getProject / listProjects / deleteProject
- saveSession / getSession
- appendEvent / getEvents (with filters: eventType, after, before)
- saveMasterContext / getMasterContextHistory

FileStorageService stores data in `~/.socratic-loom/`:
```
~/.socratic-loom/
  projects/{projectId}/
    project.json
    sessions/{sessionId}.json
    contexts/{contentHash}.json
    events.jsonl
```

Critical: Event log uses `fs.appendFile` (append-only), NOT read-modify-write.
All JSON files include `schemaVersion` field.

TASK 2: After storage is done, build the EventLogger singleton in `server/src/eventLogger.ts`.
- One typed method per event type
- Auto-generates id, timestamp
- Infers projectId/sessionId from current active context
- Generates traceId for prompt chains

Verify: `npx tsc --noEmit` passes with zero errors when done.
