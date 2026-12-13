# 06: Container Shape in the Label Reading

**What to build:** The Label Reading names a Container Shape from a fixed library (~15 clear packaging shapes) and whether it was seen or guessed from the product type. Unknown shapes fall back by product type, then to "glass"; `packaging` stays derived for compatibility. Drawing the shapes is out of scope (UI discussion).

**Blocked by:** None (can start immediately).

**Status:** ready-for-agent

- [ ] Reader schema and prompt include the shape library
- [ ] Parser passes valid shapes, falls back for unknown ones, derives packaging
- [ ] Reveals carry the shape; old Reveals derive it from packaging
