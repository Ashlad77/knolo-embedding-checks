# Paragraph pooling for ticket search

Keep a map from each passage to its parent ticket. Index the history and the resolution as separate chunks. Score a ticket by its best passage, then rank unique ticket IDs. This lets a short resolution compete even when many earlier paragraphs document routine checks.

Here the history consists of five copies of one paragraph. Reusing that paragraph's vector is exact for the maximum. It would change a mean unless you accounted for multiplicity. The split index returned 12/12 unique correct answers. Keeping only the resolutions also returned 12/12. All questions target the resolution, so this does not justify deleting the history in a real help desk.

See runs.separate and runs.resolutionOnly in observations.json. With varied source lengths, also check whether longer records win more often just because they have more chances to match.
