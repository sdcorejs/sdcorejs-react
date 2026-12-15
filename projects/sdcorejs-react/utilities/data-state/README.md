# Data attributes

Import sdIsEmpty and sdSerializeDataValue from @sdcorejs/react/utilities/data-state. Empty arrays count as empty and serialize to []. Keep passwords and secrets out of data attributes. Includes the v19 utilities/data-state contract, with an empty string fallback when a custom toJSON returns undefined.
