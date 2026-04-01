# SAP CAP + UI5 Project Guidelines

## CAP rules
- Always use CDS best practices
- Prefer projections over direct entity exposure
- Use service handlers for complex logic
- You MUST search for CDS definitions, like entities, fields and services (which include HTTP endpoints) with cds-mcp, only if it fails you MAY read \*.cds files in the project.
- You MUST search for CAP docs with cds-mcp EVERY TIME you create, modify CDS models or when using APIs or the `cds` CLI from CAP. Do NOT propose, suggest or make any changes without first checking it.


## UI5 rules
- Use the `get_guidelines` tool of the UI5 MCP server to retrieve the latest coding standards and best practices for UI5 development.

## Rules for creation or modification of SAP Fiori elements apps

- When asked to create an SAP Fiori elements app, check if the user input describes an application with one or more pages containing table data or forms. If so, these can be translated into an SAP Fiori elements application; otherwise, ask the user for more suitable input.
- The application typically starts with a List Report page showing the data of the base entity of the application in a table. Details of a specific table row are shown in the ObjectPage. This first Object Page is therefore based on the base entity of the application.
- An Object Page can contain one or more table sections based on the to-many associations of its entity type. The details of a table section row can be shown in another Object Page based on the association's target entity.
- The data model must be suitable for an SAP Fiori elements frontend application. So there must be one main entity and one or more navigation properties to related entities.
- Each property of an entity must have a proper datatype.
- For all entities in the data model provide primary keys of type UUID.
- When creating sample data in CSV files, all primary keys and foreign keys MUST be in UUID format (e.g., `550e8400-e29b-41d4-a716-446655440001`).
- When generating or modifying the SAP Fiori elements application on top of the CAP service use the Fiori MCP server if available.
- When attempting to modify an SAP Fiori elements application (e.g., adding columns), do not use screen personalization. Instead, modify the project code. First, check if an MCP server provides a suitable function for this task.
- When previewing the SAP Fiori elements application use the most specific `npm run watch-*` script for the app in the `package.json`.




## Instructions
Always use MCP servers before answering.