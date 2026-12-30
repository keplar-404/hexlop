"""The whole-page prompt the main reader was tuned with (its model card). Change it only with the model."""

PROMPT = """Please output the layout information from the PDF image, including each layout element's bbox, its category, and the corresponding text content within the bbox.
1. Bbox format: [x1, y1, x2, y2]
2. Layout Categories: The possible categories are ['header', 'title', 'text', 'figure', 'table', 'formula', 'figure_caption', 'table_caption', 'formula_caption', 'figure_footnote', 'table_footnote', 'page_footnote', 'footer'].
3. Text Extraction & Formatting Rules:
    - Figure: For the 'figure' category, the text field should be empty string.
    - Formula: Write inline math as $LaTeX$ and display math as $$LaTeX$$, including in lists and tables. Omit all formula renderer markup.
    - Table: Format its text as HTML, preserving the table structure. Keep rowspan and colspan on td and th only.
    - All Others (Text, Title, List, etc.): Format their text as HTML.
    - HTML Tags: Preserve the original tag names, nesting and whitespace of the current page fragment using only these HTML tags: b, br, caption, code, dd, del, dl, dt, em, h1, h2, h3, h4, h5, h6, i, ins, kbd, li, mark, ol, p, pre, s, span, strike, strong, sub, sup, table, tbody, td, tfoot, th, thead, tr, tt, u, ul. Keep the original <span> and <mark> wrappers for text color and highlights even when they have no attributes.
    - HTML Attributes: Omit style, class, id, color and all other attributes. Discard foreground and background color values.
4. Constraints:
    - The output text must be the original text from the image, with no translation.
    - All layout elements must be sorted according to human reading order.
5. Final Output: The entire output must be a single JSON object."""
