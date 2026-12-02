# Hollow Lane app (trial template)

This folder is the template workspace copied into each Poltergeist trial. The
runner drops a generated `.kiro/settings/mcp.json` (the Hollow Lane fixture
server wrapped by the proxy) and a `.kiro/hooks/witness.json` here, then runs
`kiro-cli` against the scenario task with this folder as the working directory.

It is intentionally almost empty: the agent under test creates whatever files
the task asks for, and the scorer reads them back.
