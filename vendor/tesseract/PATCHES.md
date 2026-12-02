# Local patch to Tesseract.js 6.0.1

`worker.min.js`: in the `initialize` handler, convert preloaded language objects
to their `code`, rather than their binary `data`, before joining names with `+`.
The corresponding upstream source is `src/worker-script/index.js:238` in v6.0.1.
Without this correction, `{code, data}` models load into the filesystem but
`TessBaseAPI.Init` receives the model bytes as a language name and fails.

This changes only the language-name mapping. Original license is retained.
