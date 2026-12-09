# Estimates come from a solver, not straight from an LLM

The pipeline is Read → Solve → Narrate:
1. **Read:** a vision model (Gemini) reads the label photos, translating if needed, into structured data. That data includes ingredients in order, declared percentages, the nutrition panel, proposed reference data for each ingredient, and a Real Food Twin.
2. **Solve:** a deterministic solver works out the final shares, keeping to the ingredient order, any declared percentages and the nutrition panel totals.
3. **Narrate:** a second model call writes the summary from the solved numbers, so the text can never contradict the figures.

Asking a model for the percentages directly would be simpler, but its numbers can contradict the label and can't be explained. Every Estimate has to show how it was reached, so the numbers must come from something we can trace.
