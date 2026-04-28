# STRATEGY.md — Socratic Loom / Nexus Protocol
**Version:** 1.0
**Last updated:** 260428
**Status:** Active — supersedes prior strategic framing in SOCRATIC-LOOM-SPRINT-BIBLE.md where they conflict

---

## What we are

The Socratic Loom is the reference implementation of an emerging protocol for **auditable, multi-model inquiry**. The protocol — provisionally called `.logic` — specifies how an LLM orchestration layer should accept structured constraints, fan out to multiple models, reconcile their outputs, and present results as a navigable, depth-tiered artifact rather than a prose blob.

We are building two things in parallel: a usable product (the Loom) and a publishable specification (the protocol). The product validates the protocol. The protocol gives the product structural defensibility.

## What we sell, and to whom

We are not selling a "better LLM interface." We are selling **verifiable inquiry** to people who need their AI-assisted output to be defensible.

Three revenue motions, in priority order:

### Motion 1 — FASO (Fractional AI Strategy & Orchestration)
Mid-market firms in legal, compliance, and finance who need AI deployed but cannot afford Big-4 SI engagements. Monthly retainers, $5K–$25K/month. Delivery instrument: the Loom plus engagement-specific `.logic` libraries. Each engagement produces reusable constraint patterns that strengthen the protocol.

### Motion 2 — VaaS (Verification-as-a-Service)
Engineering teams already deploying agents on LangChain, CrewAI, AutoGen, or similar frameworks who have been burned by hallucination in production. They call our consensus + constraint API as a verification step in their existing pipeline. Pricing: per-verification ($0.05–$0.50), enterprise tier with audit-grade logging. Plug-in, not rip-and-replace.

### Motion 3 — Protocol publication (24-month horizon)
Public `.logic` spec. Open reference implementation. Monetization through hosted Loom, enterprise support, certification, commercial constraint libraries. This is the long game; FASO and VaaS fund it.

## What we are not building (right now)

- A consumer or prosumer chat interface
- A vertical legal-tech SaaS product (deferred to month 12+, contingent on FASO signal)
- An agent framework that competes with LangChain/CrewAI
- A model lab or fine-tuning service
- An "AI for everyone" platform

The consumer/prosumer LLM interface play is paused, not abandoned. We earn the right to return to it by generating revenue through infrastructure work first.

## The market thesis

The agentic AI market is growing 40%+ annually but 86–89% of enterprise pilots fail. Failure modes: governance gaps, hallucination in production, agent sprawl, vendor lock-in, integration debt. The parties best positioned to address these problems (model labs, framework vendors, system integrators) profit from the inefficiency. There is a structural opening for an independent player to ship the verification substrate the market keeps describing but no incumbent will build.

Our architecture (stream interception, `.logic` constraint format, multi-model fan-out, SLM Judge consensus) maps directly onto the published pain points. We are closer to a market-fit answer than the framing in the Sprint Bible suggested.

## The product story (sellable version)

> Reading multiple models is too much work, but querying just one means you miss the angles the others would have caught. The Loom does the comparison automatically and shows you what the models agreed on, what they disagreed on, and lets you decide what to keep. You stay in charge of the answer; we just remove the reading tax — and we leave behind an audit trail of how the answer was assembled.

This is the version to memorize. It works for FASO buyers and VaaS buyers with minor framing adjustments.

## The augmentation framing (not replacement)

The Loom is explicitly an augmentation tool. The user defines constraints, navigates depth, selects nodes, and assembles composites. The system performs comparison labor; the human retains authorial credit. This positions us against the dominant "agent does the work for you" framing and toward buyers who care about retaining ownership of their reasoning — which is most regulated-industry professionals.

## Protocol thesis

`.logic` should become to structured inquiry what Markdown is to formatted text or what MCP is to tool exposure: a specification simple enough to implement in a weekend, expressive enough to capture real workflows, and open enough that no single vendor controls it. We publish the spec. We build the canonical reference implementation. We monetize the implementation. The protocol travels with our customers.

We will know the protocol is working when:
1. A third party (not us, not a contractor) implements a `.logic`-compatible tool or library
2. An agent framework adopts the response schema as an internal format
3. Vendors begin publishing conformance claims
4. Real GitHub issues come from real users trying to fit the spec to their use cases
5. Academic citations appear in the multi-agent consensus literature

If none of these signals appear within 18 months of publishing the draft, the protocol thesis is wrong or the timing is wrong, and we re-evaluate.

## What changes operationally

**Sprint Bible:** Technical execution remains as specified. Stream interception, `.logic` files, SLM Judge, multi-model fan-out — all still the priority work. The architecture is correct.

**Pitch and positioning:** Lead with verification, not UX. Lead with augmentation, not automation. Lead with auditability for regulated buyers, not "better reading experience" for prosumers.

**FASO:** Reframed from "fractional AI strategy" to "fractional AI strategy with governance-grade verification built in." Same delivery, sharper pitch. ICP narrowed to mid-market legal, compliance, and finance for the first 12 months.

**Documentation:** Every FASO engagement produces a sanitized case-study artifact. Every reusable `.logic` pattern goes into a library that feeds the protocol draft.

**New surface area:** A small VaaS API wrapper exposing the consensus layer. Spec it now; build it when a real buyer asks.

## Risks and what would invalidate this

- **No FASO retainer in 9 months:** Offer is wrong, targeting is wrong, or execution is failing. Re-evaluate.
- **No protocol engagement in 18 months from publication:** Protocol thesis is wrong or early. Continue product motions, drop protocol track.
- **A foundation lab ships consensus + depth + constraints natively:** Our architectural moat narrows. Pivot to vertical specialization or get acquired.
- **Founder bandwidth collapse:** Solo execution across FASO + VaaS + protocol + Arena + legal proceedings is high. Honest reassessment monthly.

## What success looks like, by horizon

**3 months:** Strategy committed. Repo updated. `.logic` draft published. First five informational conversations completed. First FASO prospect in active discussion.

**6 months:** First FASO retainer signed. Two case studies in progress. VaaS spec public. One agent-framework team in conversation about VaaS.

**12 months:** Two to four FASO clients. $15K–$30K MRR. First VaaS pilot live. Protocol draft v0.3 published with at least one external contributor.

**24 months:** Sustainable revenue from FASO + VaaS. Protocol has measurable external adoption. Decision point on vertical product spinout vs. doubling down on protocol.
