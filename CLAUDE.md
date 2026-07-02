# Comfyable

## Mission

Comfyable is a TypeScript toolkit for building applications on top of ComfyUI.

It is **not** a replacement for ComfyUI.
It is **not** another graphical frontend.
It is an SDK that makes integrating, automating, and extending ComfyUI pleasant for developers.

The project should feel similar to:

* Prisma
* Drizzle ORM
* Octokit
* Docker SDK
* FFmpeg wrappers

The emphasis is:

* clean APIs
* excellent TypeScript support
* modular architecture
* composability
* reliability
* zero unnecessary abstractions

Every feature must solve a real problem encountered while using ComfyUI.

No speculative development.

---

# Development Philosophy

Development follows this cycle:

Use ComfyUI
↓

Encounter friction
↓

Design the smallest abstraction that removes that friction
↓

Implement

↓

Use it immediately inside the playground

↓

Refactor only after multiple use cases emerge

Every public API must exist because it solved a real workflow.

---

# Technology

Language

* TypeScript
* ESM
* Node.js LTS

Package Manager

* pnpm

Repository

Monorepo

Recommended tooling

* tsup
* Vitest
* ESLint
* Prettier
* Changesets

Documentation

* Typedoc
* Markdown

---

# Repository Layout

comfyable/

apps/
playground/

packages/

client/
workflow/
execution/
queue/
assets/
registry/
types/
utils/
cli/

examples/

basic/
batch/
desktop/

docs/

---

# Architectural Principles

Every package has one responsibility.

Dependencies should always point inward.

Example

workflow

depends on

types

but

types

must never depend on

workflow

Avoid circular dependencies.

The client package is the only package that communicates with ComfyUI.

Every other package builds on top of it.

---

# Package Responsibilities

## client

Responsible for

* REST API
* WebSocket
* authentication if needed
* connection management
* retries
* uploads
* downloads

No workflow manipulation belongs here.

---

## workflow

Responsible for

* loading workflow JSON
* editing nodes
* replacing inputs
* replacing prompts
* replacing seeds
* serialization
* validation

No networking.

---

## execution

Responsible for

* monitoring execution
* progress
* events
* cancellation
* execution lifecycle

---

## queue

Responsible for

* submit
* history
* queue inspection

---

## assets

Responsible for

* image upload
* output download
* metadata

---

## registry

Responsible for

* models
* custom nodes
* installed capabilities

---

## cli

Thin wrapper around the SDK.

The CLI should never duplicate SDK logic.

---

# Public API Style

Favor

const workflow = await Workflow.load(...)

over

loadWorkflow(...)

Prefer objects over collections of helper functions.

Avoid giant utility modules.

---

Good

const workflow = await Workflow.load("workflow.json")

workflow
.setPrompt(...)
.setSeed(...)
.replaceImage(...)

await client.run(workflow)

Bad

replacePrompt(json)

replaceSeed(json)

replaceImage(json)

submitWorkflow(json)

---

# Coding Standards

Prefer immutable APIs where practical.

Functions should be small.

Avoid inheritance.

Prefer composition.

Use async/await.

Avoid classes unless they represent stateful resources such as

Client

Execution

Workflow

---

# Error Handling

Every error should include

* operation
* endpoint if applicable
* original error
* helpful message

Avoid generic Error("failed").

---

# Testing

Every public API requires tests.

Prefer integration tests whenever networking is involved.

Unit tests are appropriate for pure workflow manipulation.

---

# Documentation

Every exported symbol should have documentation.

Every package should contain

README.md

with

Purpose

Installation

Examples

API

---

# Playground

The playground is the primary consumer of the SDK.

Every new feature should immediately be demonstrated there.

If the playground cannot consume the API elegantly, redesign the API.

---

# Versioning

Semantic Versioning.

Breaking changes require deliberate review.

---

# Immediate Milestones

Milestone 1

Establish monorepo.

Configure TypeScript.

Configure build.

Configure linting.

Configure testing.

Configure package boundaries.

Milestone 2

Implement REST client.

Implement WebSocket connection.

Successfully connect to ComfyUI.

Milestone 3

Submit existing workflow.

Receive execution events.

Download outputs.

Milestone 4

Workflow abstraction.

Load workflow JSON.

Modify prompts.

Modify seeds.

Replace images.

Milestone 5

Developer experience improvements.

Typed APIs.

Examples.

CLI.

Documentation.

---

# Definition of Done

A feature is complete when

* implemented
* tested
* documented
* demonstrated inside the playground

No feature is complete before all four are true.

---

# Instructions for Claude

Act as the lead software architect for this repository.

When implementing features:

* preserve modularity
* avoid premature abstraction
* prioritize API quality over implementation cleverness
* keep package boundaries strict
* write maintainable TypeScript
* produce production-quality code
* explain architectural decisions when introducing new abstractions

The long-term objective is to create the best developer SDK for ComfyUI in the TypeScript ecosystem.

