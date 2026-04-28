# `.logic` — Specification Draft v0.1
**Status:** Working draft. Subject to change. Not yet recommended for production use.
**Last updated:** 260428

## Purpose

`.logic` is a file format and runtime contract for **structured, multi-model inquiry**. It specifies how a user (or upstream agent) declares the constraints, depth structure, and consensus requirements for an LLM-assisted reasoning task, and how a conformant orchestration layer should fulfill that declaration.

The goal is to make AI-assisted reasoning auditable, portable, and model-agnostic. A `.logic` file should be readable by humans, executable by orchestrators, and interpretable across vendors.

## Design principles

1. **Human-readable by default.** A practitioner should be able to read a `.logic` file and understand what reasoning task it specifies without consulting documentation.
2. **Provenance is first-class.** Every output traces back to its constraints, the models that generated it, and the consensus that approved it.
3. **Augmentation over automation.** The user retains authorship; the format describes what the system does on the user's behalf, never what it does in their stead.
4. **Disagreement is information.** When models disagree, the format requires that disagreement be surfaced, not resolved by silent majority vote.
5. **Conformance is testable.** A `.logic` runtime should be checkable against a standard test suite.

## File structure (working draft)

```yaml
logic_version: "0.1"

inquiry:
  intent: "Identify the strongest counterarguments to the cited motion"
  domain: "civil-procedure"
  output_format: "hierarchical-outline"

constraints:
  required_sources:
    - type: "case-law"
      jurisdiction: "CA"
  prohibited:
    - "speculation beyond cited authority"
    - "policy arguments without doctrinal grounding"
  citation_required: true
  
depth_schema:
  - level: 1
    label: "Headline counterarguments"
    target_token_budget: 200
  - level: 2
    label: "Doctrinal basis for each"
    target_token_budget: 600
  - level: 3
    label: "Counter-counterarguments and weaknesses"
    target_token_budget: 1500
  - level: 4
    label: "Full analysis with citations"
    target_token_budget: 4000
    expand_on_demand: true

models:
  primary:
    - "claude-opus-4-7"
    - "gpt-5-pro"
    - "gemini-3-ultra"
  consensus_judge:
    model: "claude-haiku-4-5"
    threshold: 0.7
  fallback_strategy: "single-model-best-effort"

steering_operations_allowed:
  - "expand"
  - "narrow"
  - "challenge"
  - "alternative"
  - "source-check"

audit:
  log_level: "full"
  retain_dissent: true
  signature_required: false
```

## Response schema

A conformant runtime returns a tree of nodes. Each node:

```typescript
interface LogicNode {
  id: string;
  parent_id: string | null;
  depth_level: number;
  
  content: {
    title: string;
    summary: string | null;       // depth 2
    detail: string | null;        // depth 3  
    full_prose: string | null;    // depth 4
  };
  
  provenance: {
    contributing_models: string[];
    consensus_score: number;       // 0.0 to 1.0
    dissent: DissentRecord[];
    constraint_set_hash: string;
    parent_lineage: string[];
  };
  
  steering_state: {
    available_operations: string[];
    expansion_status: "collapsed" | "summary" | "detail" | "full";
  };
}

interface DissentRecord {
  model: string;
  position: string;
  rationale: string;
}
```

## Steering operations

A user (or downstream agent) can invoke operations on any node. Each operation produces a new generation cycle inheriting the original `.logic` constraints plus the operation-specific context.

- **expand**: Generate the next-deeper level of detail for this node, conditioned on its current content and the original constraints.
- **narrow**: Re-generate the node's content under an additional user-supplied constraint (e.g., "focus on procedural posture only").
- **challenge**: Re-prompt with adversarial framing — generate the strongest opposition to the current content.
- **alternative**: Generate a parallel sibling node representing a different framing of the same parent topic.
- **source-check**: Validate the node's claims against the constraint set's required sources; produce a verification annotation.

Future operations may be added in subsequent spec versions. Implementations should reject unknown operations rather than silently ignoring them.

## Consensus semantics

When multiple models contribute to a node:

1. Each model independently generates a candidate at the requested depth.
2. The consensus judge model receives all candidates and produces:
   - A merged output that reflects agreement
   - A consensus score reflecting how much the candidates aligned
   - A dissent record for each model whose output materially diverged
3. Both the merged output and the dissent are returned to the runtime. The user/UI decides how to surface dissent; the spec requires that dissent NOT be silently dropped.

## Conformance

An implementation is conformant with `.logic` v0.1 if it:

1. Parses well-formed `.logic` files according to the schema above
2. Honors all declared constraints in its prompt construction
3. Produces response trees matching the response schema
4. Implements all steering operations declared as allowed in the file
5. Surfaces dissent rather than hiding it
6. Passes the conformance test suite (forthcoming, v0.2)

## Open questions

The following are explicitly unresolved in v0.1 and welcome external input:

- Should `.logic` files support inheritance / composition (e.g., one file extending another)?
- What is the right format for domain-specific constraint libraries?
- How should the spec handle non-text outputs (code, structured data, images)?
- What is the minimum metadata required for compliance-grade audit logs?
- Should there be a notion of "constraint trust levels" for hierarchical override?

## Versioning and stability

`v0.x` releases are unstable and may break compatibility. `v1.0` will commit to backward compatibility for the file format. Runtime behavior may continue to evolve under semantic versioning.

## Reference implementation

The Socratic Loom (https://github.com/bisforbenjermin/socratic-loom — currently private) is the canonical reference implementation of `.logic`. Other implementations are welcome and encouraged.

## License

(To be decided. Likely permissive — Apache 2.0 or MIT — for the spec itself, with the reference implementation under a separate license.)

## Contact

For now, GitHub issues against the reference implementation repo. A dedicated spec repo will be created when external interest warrants.
