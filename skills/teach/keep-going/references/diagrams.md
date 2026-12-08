# Diagrams

Render each diagram to SVG in `courses/<topic>/<module>/<slug>/assets/` and show it, rather than suggesting one or showing its source:

- Graphviz for static structures and flows.
- D3 for step-by-step state changes, rendered to one static SVG per state.
- ELK with SVG only when compound graphs or explicit ports need more layout control.

Check the tools first (`dot -V` for Graphviz, `npx --version` for D3 or ELK). If a tool or package is missing, ask the learner whether to install it or continue with a hand-written minimal SVG; keep environments and project dependencies untouched.

Draw the real components with their real names, values, and states, never stand-in pictures. Spell out unclear abbreviations or add brief plain-language labels inside nodes so the diagram is self-explanatory without cross-referencing formulas. Cover every compared variant rather than a subset; split into separate SVGs if a single canvas gets crowded. Let the primary relationships determine the layout; split crowded views or show successive states. Place each diagram beside the explanation it supports, and when it names concrete rows, pages, states, or values, the prose names the same ones.

Static SVGs embedded as images do not run KaTeX or parse Markdown/LaTeX math, so never leave raw `_`, `^`, or `$...$` notation in diagram labels. Render subscripts, superscripts, and symbols natively: in Graphviz, use HTML-like labels with `<SUB>` / `<SUP>` and Unicode symbols (`⊕`, `→`, `×`, `‖`); in D3, ELK, or hand-written SVGs, use `<tspan baseline-shift="sub" font-size="75%">` / `<tspan baseline-shift="super" font-size="75%">`.

Inspect the rendered output and fix misleading placement, overlaps, unreadable labels, and confusing connections before presenting it. If inspection is unavailable, say so.

Keep each diagram a static SVG file (`assets/<diagram>.svg`), without scripts or embedded pages, and name its path when you show it.
