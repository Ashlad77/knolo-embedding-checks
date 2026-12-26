# Oversize input at the embedding boundary

For a local Ollama preflight, POST one synthetic passage to /api/embed with truncate set to false. Use the same model and document prefix as the indexing job. In this fixture the first long ticket returned HTTP 400 with an explicit context length error. Test the shorter blocks with that flag too. A generic 400 alone is insufficient evidence of an oversized passage.

Keep the failed document ID and split the text near a section boundary. Do not silently fall back to a route which drops the flag. Publish a new index only after its expected passage count and parent links match the source list.

This run used nomic-embed-text:latest on Ollama 0.40.21. The reported model context was 2048. Other model versions may have different limits. See strictSingleRecord and contextMetadata in observations.json.
