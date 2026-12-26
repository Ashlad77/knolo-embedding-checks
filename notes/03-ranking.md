# Ranking ties and input order

Use a labelled question for every document. Keep a row of scores in document order for each query. A first-place tie counts as ambiguous even if taking the first record happens to return the right answer.

All twelve questions tied at the top when the tickets were embedded whole. Picking the first tied row scored 1/12. Reversing the document order also scored 1/12. Every returned ID changed, while only two questions switched between correct and incorrect. The two identical totals hide the effect of input order.

For the sleeping baby query, all twelve displayed cosine scores were 0.426104. The score matrix uses six decimals. In this run the whole vectors were identical even before scores were rounded. See runs.whole in observations.json.
