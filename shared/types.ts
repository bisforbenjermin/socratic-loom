// shared/types.ts — Core schemas for The Socratic Loom
// Both client and server import from this file via @shared/types
// All IDs are UUID strings. All timestamps are ISO 8601 strings.

/** Storage format version — increment when schema changes require migration */
export const SCHEMA_VERSION = 1;

// ─── OUTLINE ────────────────────────────────────────────

/** A single node in a structured outline extracted from an LLM response */
export interface OutlineNode {
  /** UUID for this node */
  id: string;
  /** UUID of the parent node, or null for root nodes */
  parentId: string | null;
  /** Short summary or section heading (used in collapsed outline view) */
  title: string;
  /** The complete prose this node represents (shown on expand) */
  fullText: string;
  /** Which LLM generated the original response (e.g. "claude-haiku-4-5", "gpt-4o") */
  sourceModel: string;
  /** UUID of the prompt (Exchange) that produced the response containing this node */
  sourcePromptId: string;
  /** Order among siblings, 0-indexed */
  position: number;
  /** Nesting depth, 0 = root */
  depth: number;
  /** Extensible bag for additional data: confidence scores, token counts, etc. */
  metadata: Record<string, unknown>;
}

/** A complete outline extracted from a single LLM response */
export interface OutlineResponse {
  /** UUID */
  id: string;
  /** UUID of the Exchange (prompt) that triggered this response */
  promptId: string;
  /** The model that generated the original natural-language response */
  model: string;
  /** The cheap model that performed Phase 2 outline extraction */
  extractionModel: string;
  /** The extracted outline nodes */
  nodes: OutlineNode[];
  /** The original unstructured response text from the primary model */
  rawResponse: string;
  /** ISO 8601 */
  timestamp: string;
  /** complete = full extraction succeeded; partial = stop or degraded; error = extraction failed */
  status: 'complete' | 'partial' | 'error';
  /** Token usage for the primary model call, null if unavailable */
  tokenUsage: TokenUsage | null;
  /** Token usage for the extraction model call, null if unavailable */
  extractionTokenUsage: TokenUsage | null;
}

// ─── TOKEN TRACKING ─────────────────────────────────────

/** Token usage and cost estimate for a single API call */
export interface TokenUsage {
  /** Tokens in the prompt/input */
  promptTokens: number;
  /** Tokens in the completion/output */
  completionTokens: number;
  /** Model identifier (used to look up pricing) */
  model: string;
  /** Estimated cost in USD based on published pricing at time of call */
  estimatedCost: number;
  /** ISO 8601 timestamp of the API call */
  timestamp: string;
}

// ─── MASTER CONTEXT ─────────────────────────────────────

/**
 * The user's curated working document for a project.
 * Uses content-addressable versioning: contentHash is the canonical version ID.
 * displayVersion is a human-readable incrementing counter for the UI only.
 * Forking (rewind + edit) is safe because hashes are derived from content, not sequence.
 */
export interface MasterContext {
  /** UUID */
  id: string;
  /** UUID of the owning project */
  projectId: string;
  /** Human-readable title for this context document */
  title: string;
  /** The full text content of the context document */
  content: string;
  /** SHA-256 hash of content — the real, fork-safe version identifier */
  contentHash: string;
  /** Incrementing integer for display only; not used for version logic */
  displayVersion: number;
  /** contentHash of the version this was derived from, null for the initial version */
  parentHash: string | null;
  /** ISO 8601 */
  lastUpdated: string;
}

// ─── PROJECT & SESSION ──────────────────────────────────

/** A container for all work on a specific task or topic */
export interface Project {
  /** UUID */
  id: string;
  /** Display name */
  name: string;
  /** Short description */
  description: string;
  /** contentHash of the currently active MasterContext, null if no context set */
  masterContextHash: string | null;
  /** Ordered list of Session UUIDs belonging to this project */
  sessionIds: string[];
  /** ISO 8601 */
  createdAt: string;
  /** ISO 8601 — updated on every mutation */
  updatedAt: string;
  /** Always SCHEMA_VERSION at time of creation; used for migration detection */
  schemaVersion: number;
}

/** A single working session within a project */
export interface Session {
  /** UUID */
  id: string;
  /** UUID of the owning project */
  projectId: string;
  /** ISO 8601 */
  startedAt: string;
  /** ISO 8601, or null if the session is still active */
  endedAt: string | null;
  /** Ordered list of Exchange UUIDs in this session */
  exchangeIds: string[];
}

/** A single prompt-response cycle within a session */
export interface Exchange {
  /** UUID */
  id: string;
  /** UUID of the owning session */
  sessionId: string;
  /**
   * Trace ID (UUID) generated when the user hits Send.
   * Propagated to all events in the prompt→response→selection→composite chain
   * for end-to-end correlation in the event log.
   */
  traceId: string;
  /** The user's prompt text as submitted */
  prompt: string;
  /** The model that was targeted for this prompt */
  model: string;
  /** contentHash of the MasterContext injected into this prompt, null if none */
  masterContextHash: string | null;
  /** The extracted outline produced by this exchange */
  outlineResponse: OutlineResponse;
  /** Token usage for the primary model call in this exchange */
  tokenUsage: TokenUsage;
  /** ISO 8601 */
  timestamp: string;
}

// ─── COMPOSITE ──────────────────────────────────────────

/**
 * A user-curated combination of nodes from one or more outline responses.
 * Designed to be routed to a synthesis model.
 * Nodes store SNAPSHOTS at clip time — composites survive rewinds and source deletion.
 */
export interface CompositeOutline {
  /** UUID */
  id: string;
  /** UUID of the owning project */
  projectId: string;
  /** The clipped nodes in user-defined order */
  nodes: CompositeNode[];
  /** ISO 8601 */
  createdAt: string;
  /** ISO 8601 */
  updatedAt: string;
}

/** A single node in a composite — stores a snapshot, not a live reference */
export interface CompositeNode {
  /** UUID of the OutlineResponse this node came from (provenance) */
  sourceOutlineId: string;
  /** UUID of the original OutlineNode (provenance) */
  sourceNodeId: string;
  /** Snapshot of the node title at the time of clipping */
  snapshotTitle: string;
  /** Snapshot of the full prose at the time of clipping */
  snapshotFullText: string;
  /** The model that generated this node's content */
  sourceModel: string;
  /** Optional annotation added by the user when building the composite */
  userAnnotation: string;
  /** Order within the composite, 0-indexed */
  position: number;
}

// ─── ADVISORS ───────────────────────────────────────────

/** A passive monitor that evaluates outlines against user-defined constraints */
export interface Advisor {
  /** UUID */
  id: string;
  /** Display name (e.g. "Strategic Alignment") */
  name: string;
  /** Description of what this advisor monitors for */
  description: string;
  /** System prompt that configures the advisor's evaluation behavior */
  systemPrompt: string;
  /** List of constraint strings the advisor enforces */
  constraints: string[];
  /** Controls how readily the advisor fires alerts */
  sensitivity: 'low' | 'medium' | 'high';
  /** Model to use for evaluations — defaults to cheapest available */
  model: string;
  /** Whether this advisor runs automatically after each outline is received */
  isActive: boolean;
}

/** A single alert produced by an advisor evaluation */
export interface AdvisorAlert {
  /** UUID of the OutlineNode that triggered this alert */
  nodeId: string;
  /** UUID of the Advisor that generated this alert */
  advisorId: string;
  /** Severity level */
  severity: 'info' | 'warning' | 'critical';
  /** Human-readable explanation of the concern */
  message: string;
}

// ─── EVENT LOG ──────────────────────────────────────────

/** All possible event types in the append-only event log */
export type EventType =
  | 'prompt_sent'
  | 'response_received'
  | 'node_selected'
  | 'node_discarded'
  | 'node_annotated'
  | 'composite_created'
  | 'composite_routed'
  | 'context_updated'
  | 'session_rewound'
  | 'model_switched'
  | 'sidebar_query'
  | 'advisor_evaluation'
  | 'advisor_alert_dismissed';

/** Typed payload shapes keyed by EventType — ensures payload matches event */
export interface EventPayloads {
  prompt_sent: {
    model: string;
    promptText: string;
    /** contentHash of injected context, null if none */
    masterContextHash: string | null;
  };
  response_received: {
    model: string;
    outlineResponseId: string;
    tokenCount: number;
  };
  node_selected: {
    outlineResponseId: string;
    nodeId: string;
  };
  node_discarded: {
    outlineResponseId: string;
    nodeId: string;
  };
  node_annotated: {
    nodeId: string;
    annotation: string;
  };
  composite_created: {
    compositeOutlineId: string;
    sourceNodes: { outlineId: string; nodeId: string }[];
  };
  composite_routed: {
    compositeOutlineId: string;
    targetModel: string;
  };
  context_updated: {
    previousHash: string | null;
    newHash: string;
    changeDescription: string;
  };
  session_rewound: {
    rewoundToExchangeId: string;
    discardedExchangeIds: string[];
  };
  model_switched: {
    fromModel: string;
    toModel: string;
  };
  sidebar_query: {
    anchoredNodeId: string;
    model: string;
    queryText: string;
    responseText: string;
  };
  advisor_evaluation: {
    advisorId: string;
    outlineResponseId: string;
    alerts: AdvisorAlert[];
  };
  advisor_alert_dismissed: {
    advisorId: string;
    nodeId: string;
    alertMessage: string;
  };
}

/**
 * A single entry in the append-only JSONL event log.
 * Generic over EventType so payload is narrowed to the correct shape.
 */
export interface EventLogEntry<T extends EventType = EventType> {
  /** UUID */
  id: string;
  /** ISO 8601 */
  timestamp: string;
  /**
   * Trace ID linking all events in the same prompt→response→action chain.
   * null for events that are not part of a traced chain (e.g. context edits).
   */
  traceId: string | null;
  /** UUID of the project this event belongs to */
  projectId: string;
  /** UUID of the active session, null for project-level events */
  sessionId: string | null;
  /** The type of event */
  eventType: T;
  /** Payload shape is narrowed by T */
  payload: EventPayloads[T];
}
