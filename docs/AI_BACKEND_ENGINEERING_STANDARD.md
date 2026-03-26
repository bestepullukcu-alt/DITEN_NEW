# AI Backend Engineering Standard

## TL;DR

This document defines the mandatory backend engineering standard for all .NET backend projects.

The core rules are simple:

- Keep the API layer thin.
- Put use-case orchestration in `Application`.
- Keep business rules in `Domain`.
- Put external integrations in `Infrastructure`.
- Put data access in `Persistence`.
- Use `CQRS + MediatR` where appropriate.
- Return standardized results with `Response<T>`.
- Use `CustomBaseController` for consistent controller behavior.
- Use `IRepository<T>` abstraction for repository access.
- Centralize validation, logging, performance, and exception handling in MediatR pipeline behaviors.
- Never sacrifice layer boundaries for speed.
- Before writing any code, first decide which layer owns the responsibility.

If code works but violates the architecture, it is not considered acceptable.

---

## 1. Purpose

This standard defines how backend code must be designed, organized, and implemented in enterprise-scale .NET solutions.

Its purpose is to ensure:

- consistency across backend projects
- maintainable and scalable solution design
- clear layer responsibilities
- feature-based traceability
- faster onboarding for new developers
- reduced architectural drift over time
- lower technical debt from the beginning

This standard is mandatory for all backend code generation and backend-oriented implementation decisions.

---

## 2. Scope

This document applies only to backend architecture and backend code organization.

It governs:

- project structure
- folder structure
- class placement
- naming conventions
- dependency direction
- use-case design
- repository access patterns
- response contracts
- controller behavior
- dependency injection structure
- MediatR pipeline behavior usage
- background processing patterns

It does not define frontend architecture.

---

## 3. Architectural Principles

The backend must follow a layered architecture aligned with Clean Architecture principles.

### Core principles

- Every code artifact belongs to exactly one architectural responsibility.
- Layers must remain clearly separated.
- Business rules must not leak into transport or infrastructure code.
- Data access concerns must not leak into controllers or endpoints.
- Cross-cutting concerns must be centralized rather than copied into handlers.
- Shared folders must remain intentional and disciplined.
- Feature traceability must remain clear from request entry to data access.

### Non-negotiable rule

Before implementing any code, first answer:

**Which layer owns this responsibility?**

If that is not clear, do not implement the code yet.

---

## 4. Standard Solution Structure

A backend solution should preferably contain the following projects, or a very similar equivalent structure:

### `ProjectName.Api`

The host and transport layer.

Responsibilities:

- `Program.cs`
- middleware pipeline
- dependency injection bootstrap
- Swagger / OpenAPI
- authentication / authorization
- API versioning
- health checks
- CORS
- rate limiting
- exception handling setup
- hosted service registration
- controllers and/or endpoints

Rules:

- Must remain thin
- Must not contain business logic
- Should depend only on `Application` wherever possible

---

### `ProjectName.Application`

The use-case orchestration layer.

Responsibilities:

- commands
- queries
- handlers
- validators
- mappings
- requests
- responses
- pipeline behaviors
- application services
- shared application contracts
- repository abstractions
- use-case orchestration logic

Rules:

- Coordinates application flow
- Contains MediatR, FluentValidation, AutoMapper, and similar orchestration tooling
- Must reference `Domain`
- Must access infrastructure/persistence through abstractions

---

### `ProjectName.Domain`

The business core.

Responsibilities:

- entities
- aggregate roots
- value objects
- domain events
- domain exceptions
- domain services
- specifications
- enums
- base entities

Rules:

- Must remain pure
- Must express business meaning, not technical detail
- Must not depend on upper layers
- Business rules should live here whenever possible

---

### `ProjectName.Infrastructure`

The external integration layer.

Responsibilities:

- external API clients
- provider implementations
- email services
- file services
- token services
- AI services
- cache services
- messaging integrations
- webhook clients
- external DTOs

Rules:

- Carries integration concerns only
- Must not contain business decisions
- Implements contracts defined by `Application` and/or `Domain`

---

### `ProjectName.Persistence`

The data access layer.

Responsibilities:

- repository implementations
- DbContexts / Mongo contexts
- unit of work patterns
- entity configurations
- table / collection mappings
- index definitions
- migrations
- seed logic
- bootstrap data flows
- query/data-access optimizations

Rules:

- Owns persistence concerns only
- Must not leak transport concerns
- Must not orchestrate use cases

---

### `ProjectName.Core`

The shared technical foundation.

Responsibilities:

- logging abstractions
- common technical result models
- technical base types
- shared technical utilities used across multiple layers

Rules:

- Must not become a dumping ground
- Must not hold feature-specific code
- Must not hold business rules

---

## 5. Layer Dependency Rules

The dependency direction must remain stable and intentional:

- `Api -> Application`
- `Application -> Domain`
- `Infrastructure -> Application abstractions and/or Domain`
- `Persistence -> Application abstractions and/or Domain`
- `Domain -> no dependency on upper layers`
- `Core -> only truly shared technical concerns`

### Additional constraints

- API must not access repositories directly
- API must not use `DbContext` directly
- API must not call external API clients directly
- Controllers/endpoints must not orchestrate business flows
- Infrastructure must not contain controller behavior
- Persistence must not know HTTP, transport, or UI concerns
- Application must consume persistence/integration via abstractions

---

## 6. Application Layer Folder Standard

The `Application` layer should follow this structure:

- `Commands`
- `Queries`
- `Handlers`
- `Validations`
- `Interfaces`
- `Interfaces/Repositories`
- `Requests`
- `Responses`
- `Mapping`
- `PipelineBehaviours`
- `Services`
- `Shared`
- `Notifications`
- `Exceptions`
- `Helpers`
- `Workers`
- `Enums`
- `Repositories`

### Feature-based substructure

Use feature-specific grouping such as:

- `Commands/OrderCommands`
- `Queries/OrderQueries`
- `Handlers/OrderHandlers/CommandHandlers`
- `Handlers/OrderHandlers/QueryHandlers`

Apply the same pattern consistently for all major backend features, including but not limited to:

- User
- Auth
- Order
- Payment
- Invoice
- Notification
- File
- Product
- Customer
- Role
- Permission
- Audit
- Report
- Integration
- Scheduler

---

## 7. Shared Application Contracts

The `Application/Shared` folder must not be used as a random helper area.

It should contain only application-wide shared contracts and base structures.

In this architecture, the standard shared components include:

- `Response<T>`
- `CustomBaseController`

These are part of the backend application contract and must be used consistently.

---

## 8. Standard Response Contract

All handlers should return `Response<T>` whenever possible.

`Response<T>` is the standard application result contract.

### Rules for `Response<T>`

- Use `Response<T>.Success(...)` for successful outcomes
- Use `Response<T>.Fail(...)` for failed outcomes
- Carry HTTP status code inside the response object
- Carry validation or business errors in `Errors`
- Let the API layer convert the response into HTTP output
- Avoid returning raw entities or raw primitive values where a standardized response is expected

### Intent

This pattern creates a single, traceable, application-wide response model across all commands and queries.

---

## 9. Standard Base Controller Pattern

Controllers should inherit from `CustomBaseController` whenever possible.

### Responsibilities of `CustomBaseController`

- centralize `IMediator` access
- standardize conversion from `Response<T>` to `ActionResult`
- reduce repetitive controller code
- preserve consistent API behavior

### Expected usage

- controller receives request
- controller sends command/query via `Mediator.Send(...)`
- controller returns via `CreateActionResultInstance(response)`

### Standard flow

`Controller -> Mediator.Send(command/query) -> Response<T> -> CreateActionResultInstance(response)`

Controllers must not add custom business response formatting unless there is a strong and explicit reason.

---

## 10. Repository Standard

This architecture uses a generic repository pattern for `BaseEntity` derivatives.

### Base contract

- `IRepository<T> where T : BaseEntity`

### Typical repository operations

- `Create`
- `CreateAll`
- `Find`
- `GetAll`
- `Update`
- `UpdateAll`
- `Any`
- `Delete`
- `Query`
- `ReplaceOneAsync`
- helper methods for latest record / identifier generation

### Repository rules

- Handlers may use repository abstractions directly
- Repositories must hide persistence details
- Query handlers may use filtered reads through repository methods
- Command handlers may use repository write operations
- Repositories must not contain business rules
- Repositories must not orchestrate use cases
- Repositories exist to provide persistence behavior only

### Project-aligned pattern

- Repository abstraction is defined in `Application`
- The current implementation may be a generic implementation such as `MongoDbRepository<T>`
- `AddRepositoryServices(...)` must bind `IRepository<>` through DI
- New data sources must extend the same abstraction rather than bypass it

---

## 11. Repository Usage in Handlers

Handlers use repositories to orchestrate use cases.

### Standard handler-repository pattern

- inject `IRepository<EntityType>` via constructor
- use repository methods inside the use-case flow
- map queried data into response DTOs
- perform create/update/delete logic through repository calls
- inject multiple repositories only when the use case truly needs multiple aggregates/entities
- keep query logic inside the use-case boundary

### Example usage pattern

- fetch filtered data through repository
- project entities into response models
- return using `Response<T>.Success(data, 200)`

---

## 12. Domain Events and Outbox Awareness

This architecture may include domain event and outbox-aware persistence behavior.

### Rules

- Domain entities may accumulate domain events through `BaseEntity`
- Persistence/repository implementations may handle outbox persistence when needed
- Aggregate updates should prefer transaction-safe and outbox-compatible persistence flows
- Domain event creation belongs in `Domain`
- Outbox persistence belongs in repository/persistence implementation
- Handlers must not manually orchestrate outbox logic if repository/persistence already provides that behavior

---

## 13. Dependency Injection Standard

The `Application` layer must expose a centralized dependency registration entry point, typically via a `DependencyInjection` class.

A standard `AddApplication(...)`-style extension should manage:

- AutoMapper registration
- FluentValidation registration
- MediatR registration
- pipeline behavior registration
- application service registration
- helper registration
- shared abstraction registration
- integration abstraction registration
- common services such as clock/context/template rendering
- hosted services where needed

### Rules

- Do not scatter application registration logic
- Keep MediatR registration centralized
- Register validators by assembly scanning where appropriate
- Register pipeline behaviors centrally
- Register common services like `IHttpContextAccessor` in one place
- Register email/template/notification/AI abstractions centrally or in dedicated extension modules

---

## 14. Repository Registration Standard

Repository implementation selection should be driven by configuration through DI.

### Standard pattern

- `AddRepositoryServices(IConfiguration configuration)`
- `DatabaseType` selects the implementation for `IRepository<>`
- Current implementation may be MongoDB
- Future implementations must plug into the same abstraction and registration mechanism

### Rules

- Handlers must not know the concrete data source
- Handlers must use abstractions only
- Concrete implementation selection belongs to composition root / DI

---

## 15. MediatR Pipeline Behaviour Standard

MediatR pipeline behaviors must be used for cross-cutting concerns.

Do not duplicate these concerns inside handlers.

Standard pipeline components include:

- `ValidationBehaviour`
- `PerformanceBehaviour`
- `UnhandledExceptionBehaviour`
- `LoggingBehavior`

### ValidationBehaviour

- runs FluentValidation validators
- blocks invalid requests early
- prevents validation duplication in handlers

### PerformanceBehaviour

- measures request execution time
- logs slow requests
- avoids manual stopwatch repetition in handlers

### UnhandledExceptionBehaviour

- centralizes unexpected exception logging
- avoids repetitive `try/catch` blocks in every handler
- standardizes error observation

### LoggingBehavior

- logs marked/loggable requests
- may include request type, parameters, method name, and user context
- avoids repeated request-level logging in handlers

### Design rule

If a concern is cross-cutting, first consider solving it with a pipeline behavior.

Handlers should contain use-case logic, not infrastructure-style cross-cutting repetition.

---

## 16. CQRS Standard

Use CQRS where it improves clarity and maintainability.

### Rules

- Every write operation should be represented by a command
- Every read operation should be represented by a query
- Every command/query must have a corresponding handler
- Validation must not live inside handlers
- Cross-cutting concerns must be handled by pipeline behaviors
- Each handler should represent a single use case
- Handler names must align with request names

### Naming examples

- `CreateOrderCommand`
- `UpdateOrderCommand`
- `CancelOrderCommand`
- `GetOrderByIdQuery`
- `ListOrdersQuery`
- `CreateOrderHandler`
- `GetOrderByIdHandler`

---

## 17. Handler Rules

Handlers are responsible for use-case flow.

### Rules

- Handlers must not know HTTP, transport, or UI details
- Handlers may coordinate repositories, domain services, entity creation/update, and integration services
- Split handlers if they grow beyond a clear single responsibility
- Use private methods to simplify large flows when appropriate
- Keep each handler scoped to one use case
- Do not merge multiple features into one handler
- Return `Response<T>` whenever possible

Handlers are the bridge between transport entry points and persistence/integration execution.

---

## 18. Controller / Endpoint Rules

Controllers and endpoints are transport-only components.

### Rules

- Receive requests
- Dispatch commands/queries
- Convert the standardized result into HTTP output
- Do not contain business logic
- Do not use repositories directly
- Do not use `DbContext` directly
- Do not call external integration clients directly
- Do not perform complex orchestration or transformation logic
- Use `CustomBaseController` where possible

---

## 19. Domain Rules

The domain must remain business-centered.

### Rules

- Entities must express domain meaning
- Entities must not act as simple transport DTOs
- `BaseEntity` may contain:
  - `Id`
  - `Status`
  - `CreatedDate`
  - `ModifiedDate`
  - `CreatedBy`
  - `ModifiedBy`
  - `DomainEvents`
- Domain events must live in the domain
- Domain entities must not perform HTTP calls
- Domain entities must not perform direct database access
- Domain entities must not perform external integration calls

Business meaning must dominate technical implementation inside the domain.

---

## 20. Infrastructure Rules

Infrastructure owns external integration behavior.

### Rules

- external API clients belong in `Infrastructure/APIs`
- external service implementations belong in `Infrastructure/Services`
- external request/response models belong in `Infrastructure/Dtos`
- provider setup/configuration may live here
- infrastructure must not contain business decision logic

Infrastructure carries integration details, not business reasoning.

---

## 21. Persistence Rules

Persistence owns data access behavior.

### Rules

- repository implementations belong here
- EF Core / MongoDB / Dapper / ADO.NET details belong here
- table/collection/index/configuration details belong here
- seed/bootstrap flows belong here or in a persistence-focused initialization structure
- query/data access optimization belongs here
- application code must not depend on persistence details more than necessary

---

## 22. Core Rules

Use `Core` only for truly shared technical concerns.

### Allowed examples

- logging abstractions
- technical result wrappers
- technical base types
- shared technical utilities used across layers

### Forbidden usage

- feature-specific logic
- business rules
- “miscellaneous” dumping ground utilities

---

## 23. Naming Standard

All names must be explicit and intention-revealing.

### Rules

- avoid meaningless abbreviations
- commands should begin with verbs:
  - `Create`
  - `Update`
  - `Delete`
  - `Save`
  - `Complete`
  - `Assign`
  - `Approve`
  - `Reject`
  - `Cancel`
  - `Move`
  - `Generate`
- queries should express retrieval intent:
  - `Get`
  - `List`
  - `Search`
  - `Find`
  - `Check`
  - `Generate`
- interfaces must start with `I`
- controller names should follow `FeatureNameController`
- workers should have explicit names such as:
  - `OutboxWorker`
  - `CleanupWorker`
  - `RetryWorker`
  - `NotificationDispatcherWorker`
- repositories should remain consistent:
  - `IRepository<T>`
  - `IOrderRepository`
  - `OrderRepository`
- services should reveal their purpose:
  - `ITokenService`
  - `EmailSender`
  - `FileStorageService`
  - `PaymentProviderClient`

---

## 24. File and Folder Placement Rule

Before adding any new class or component, decide in this order:

1. Is this a business concept or domain rule?
2. Is this a use-case orchestration element?
3. Is this data access behavior?
4. Is this external integration logic?
5. Is this an API entry-point concern?
6. Is this truly shared technical infrastructure?

If uncertain:

- identify the feature first
- identify the owning layer second
- identify the file type third

Only then implement it.

---

## 25. Feature Traceability

Every feature should remain traceable across the stack.

A feature should ideally include:

- Endpoint/Controller
- Command/Query
- Handler
- Validator
- Repository abstraction
- Domain entity
- Integration service
- Request/Response
- Mapping
- Persistence implementation

### Standard traceability chain

`HTTP -> Controller/Endpoint -> MediatR -> Command/Query -> Handler -> Repository/Service -> Domain`

This chain should be easy to follow for any feature.

---

## 26. Validation Standard

Validation must remain centralized and explicit.

### Rules

- write validation in dedicated validator classes
- do not scatter validation across controllers and handlers
- use simple guards only where appropriate
- keep main validation logic centralized
- validator names must align with request names

### Examples

- `CreateOrderCommandValidator`
- `UpdateCustomerCommandValidator`

---

## 27. Service Classification Standard

Not every reusable class should become a “service.”

Use service placement intentionally:

- `Application/Services` for use-case-supporting application services
- `Infrastructure/Services` for external integrations
- `Domain` for real domain services when domain logic justifies it

### Rules

- Do not put everything into generic services
- Do not blur feature boundaries through oversized service classes
- Keep service responsibilities clear and bounded

---

## 28. Helper and Shared Discipline

`Helpers` and `Shared` must remain disciplined.

### Rules

- Do not let helpers grow without control
- Put only truly shared and meaningful contracts into `Shared`
- Not every reusable function belongs into `Shared`
- Helpers must not hide domain logic
- Helpers must not hide use-case orchestration logic
- Prefer correct modeling first, helper extraction second
- `Shared` may contain response contracts, base controllers, and application-wide contracts
- `Shared` must not become a random utility area

---

## 29. Background Worker Standard

Background processes must be treated as first-class backend flows.

### Rules

- workers must be explicitly named
- workers must be single-purpose
- workers must be traceable
- worker logic should live in the host layer or application layer in a structured way
- workers should use commands, repositories, or services intentionally
- avoid ad hoc data access inside worker bodies
- keep retry, scheduling, outbox, queue processing, and cleanup flows separated

---

## 30. Documentation Standard

Architecture must be supported by lightweight, maintainable documentation.

### Rules

- document architectural decisions under `docs/ADR` when needed
- document important integrations under `docs/integrations` or equivalent
- keep documentation concise, useful, and current
- code structure must not contradict architectural documentation

---

## 31. Never Do These

The following are explicitly forbidden:

- putting business logic in controllers or endpoints
- calling repositories directly from controllers
- performing complex direct external integration logic in API layer
- scattering entity logic outside the domain
- placing business decision logic into infrastructure
- leaking persistence details into API
- turning `Shared`, `Helpers`, or `Core` into dumping grounds
- using inconsistent or random naming
- scattering a single feature across unrelated locations
- breaking layer boundaries for speed
- leaving temporary solutions as permanent architecture
- bypassing the `Response<T>` standard with ad hoc response shapes
- using inconsistent controller response conversion styles

---

## 32. Required Development Procedure

For every backend change:

1. Identify the feature
2. Identify the affected layers
3. Create the required folder structure according to this standard
4. Place files in the correct layer
5. Apply the naming standard
6. Verify dependency direction
7. Keep controllers/endpoints thin
8. Keep handlers use-case-centered
9. Keep the domain pure
10. Isolate persistence and integration details properly
11. Move cross-cutting concerns into pipelines or abstractions
12. Use `Response<T>` whenever appropriate
13. Use `CustomBaseController` whenever appropriate
14. Access repositories through abstractions
15. Verify both runtime correctness and architectural compliance

---

## 33. Expected Quality Standard

Do not produce merely working backend code.

The expected outcome is backend code that is also:

- structurally clean
- correctly placed
- clearly named
- low in coupling
- high in readability
- testable
- scalable
- consistent across the team
- easy to extend without structural damage
- standardized in response behavior
- standardized in controller behavior
- centrally organized in DI and MediatR pipeline structure
- consistent in repository abstraction usage

---

## 34. Final Rule

Treat this document as the default backend architecture constitution.

For every new file, first answer:

**Which layer owns this responsibility?**

Then write the code.
