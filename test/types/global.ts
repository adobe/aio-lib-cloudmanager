export {}

// Package declarations must not add model names to the global namespace.
// @ts-expect-error Pipeline is available only through the module
type NotGlobal = Pipeline